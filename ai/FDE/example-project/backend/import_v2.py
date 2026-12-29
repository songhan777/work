"""从已停服的 V2 SQLite 备份导入一个租户。默认仅预检。历史审批一律不重发。"""

import argparse
import hashlib
import os
import re
import secrets
import sqlite3
from contextlib import closing
from pathlib import Path

from psycopg import connect

from .db import NAME, audit, hasher, options


def username(legacy):
    return "v2_" + legacy if len(legacy) < 3 else legacy


def run(path, tenant, apply=False):
    path = Path(path).resolve(strict=True)
    if not re.fullmatch(NAME, tenant):
        raise ValueError("租户名不合法")
    if Path(str(path) + "-wal").exists():
        raise ValueError("请先用 SQLite backup 生成独立一致快照")
    sha = hashlib.file_digest(path.open("rb"), "sha256").hexdigest()
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as src:
        src.row_factory = sqlite3.Row
        src.execute("PRAGMA trusted_schema=OFF")
        if (
            src.execute("PRAGMA integrity_check").fetchone()[0] != "ok"
            or src.execute("PRAGMA foreign_key_check").fetchone()
        ):
            raise ValueError("源库完整性检查失败")
        people = src.execute("SELECT * FROM users WHERE tenant=?", (tenant,)).fetchall()
        if not people or not all(
            re.fullmatch(NAME, username(p["id"])) and re.fullmatch(NAME, p["dept"]) for p in people
        ):
            raise ValueError("租户不存在或需先映射旧账号和部门")
        if len({username(p["id"]) for p in people}) != len(people):
            raise ValueError("短账号映射后出现重名，请先核对账号")
        docs = src.execute(
            """SELECT * FROM documents d WHERE tenant=? AND version=(
          SELECT max(version) FROM documents WHERE tenant=d.tenant AND dept=d.dept AND title=d.title)""",
            (tenant,),
        ).fetchall()
        requests = src.execute("SELECT * FROM requests WHERE tenant=? ORDER BY id", (tenant,)).fetchall()
        pending = src.execute(
            """SELECT count(*) FROM outbox o JOIN tickets t ON t.id=o.ticket_id
                      JOIN requests r ON t.request_id=r.id WHERE r.tenant=? AND o.state!='delivered'""",
            (tenant,),
        ).fetchone()[0]
        print(
            f"用户 {len(people)}，最新文档 {len(docs)}，申请 {len(requests)}，待人工核对的历史投递 {pending}"
        )
        if not apply:
            return
        with connect(**options(True)) as c:
            c.execute("SELECT pg_advisory_xact_lock(3389975)")
            if c.execute("SELECT 1 FROM legacy_imports WHERE tenant_id=%s", (tenant,)).fetchone():
                raise ValueError("租户已导入，禁止重复执行")
            admin = c.execute(
                "SELECT * FROM users WHERE tenant_id=%s AND role='admin' AND active LIMIT 1", (tenant,)
            ).fetchone()
            if (
                not admin
                or c.execute(
                    "SELECT 1 FROM documents WHERE tenant_id=%s UNION ALL SELECT 1 FROM requests WHERE tenant_id=%s",
                    (tenant, tenant),
                ).fetchone()
            ):
                raise ValueError("请先初始化目标租户，并且仅导入空白业务库")
            mapping = {}
            for p in people:
                row = c.execute(
                    """INSERT INTO users(tenant_id,department_id,username,password_hash,role,active)
                  VALUES(%s,%s,%s,%s,%s,false) RETURNING id""",
                    (
                        tenant,
                        p["dept"],
                        username(p["id"]),
                        hasher.hash(secrets.token_urlsafe(48)),
                        "member" if p["role"] == "employee" else "reviewer",
                    ),
                ).fetchone()
                mapping[p["id"]] = row["id"]
            for d in docs:
                data = "\n".join(
                    r["body"]
                    for r in src.execute(
                        "SELECT body FROM chunks WHERE document_id=? ORDER BY chunk", (d["id"],)
                    )
                )
                if not 0 < len(data) <= 200000 or not data.strip():
                    raise ValueError("文档需先拆分或修复")
                c.execute(
                    """INSERT INTO documents(tenant_id,department_id,title,version,filename,payload,created_by)
                       VALUES(%s,%s,%s,%s,'source.txt',%s,%s)""",
                    (tenant, d["dept"], d["title"], d["version"], data.encode(), admin["id"]),
                )
            for r in requests:
                reviewer = mapping[r["reviewer"]] if r["reviewer"] else None
                rid = c.execute(
                    """INSERT INTO requests(tenant_id,department_id,owner,summary,idem,status,reviewer,created_at)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id""",
                    (
                        tenant,
                        r["dept"],
                        mapping[r["owner"]],
                        r["summary"],
                        r["idem"],
                        r["status"],
                        reviewer,
                        r["created"],
                    ),
                ).fetchone()["id"]
                if r["status"] == "approved":
                    c.execute(
                        "INSERT INTO outbox(event_id,request_id,state) VALUES(gen_random_uuid(),%s,'legacy')",
                        (rid,),
                    )
                audit(c, admin, "import_request_" + str(r["id"]), rid)
            c.execute("INSERT INTO legacy_imports(tenant_id,fingerprint) VALUES(%s,%s)", (tenant, sha))
            audit(c, admin, "import_v2")
        print("已提交。账号默认停用，旧审批不重发，文档由 worker 重建。")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("snapshot")
    p.add_argument("--tenant", default=os.getenv("ADMIN_TENANT", "beichen"))
    p.add_argument("--apply", action="store_true")
    args = p.parse_args()
    run(args.snapshot, args.tenant, args.apply)
