"""版本化 SQL 只由迁移服务执行。事务锁保护并发启动，校验和防止历史脚本漂移。"""

import hashlib
import os
import re
from pathlib import Path

from psycopg import connect, sql

from .db import NAME, hasher, options, secret


def migrate():
    tenant = os.getenv("ADMIN_TENANT", "beichen")
    dep = os.getenv("ADMIN_DEPARTMENT", "finance")
    if not all(re.fullmatch(NAME, n) for n in (tenant, dep)):
        raise ValueError("管理员租户或部门标识不合法")
    password = secret("ADMIN_PASSWORD", 12)
    if len(password) > 128:
        raise ValueError("ADMIN_PASSWORD 超过 128 字符")
    if os.environ["PGUSER"] != "beichen_app":
        raise ValueError("请使用独立角色 beichen_app")
    with connect(**options(True)) as c:
        c.execute("SELECT pg_advisory_xact_lock(3389975)")
        c.execute("CREATE EXTENSION IF NOT EXISTS vector")
        c.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC")
        role = c.execute(
            "SELECT rolsuper,rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname='beichen_app'"
        ).fetchone()
        if role and any(role.values()):
            raise RuntimeError("应用角色权限过大")
        if not role:
            c.execute(
                "CREATE ROLE beichen_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS"
            )
        # libpq 生成 SCRAM 校验串，避免将明文密码写入 DDL。
        value = c.pgconn.encrypt_password(
            secret("PGPASSWORD").encode(), b"beichen_app", b"scram-sha-256"
        ).decode()
        c.execute(sql.SQL("ALTER ROLE beichen_app PASSWORD {}").format(sql.Literal(value)))
        c.execute("GRANT USAGE ON SCHEMA public TO beichen_app")
        c.execute(
            "CREATE TABLE IF NOT EXISTS schema_history (name text primary key, digest text not null, applied_at timestamptz default now())"
        )
        for path in sorted(Path(__file__).parent.glob("[0-9][0-9][0-9]_*.sql")):
            source = path.read_text("utf-8")
            digest = hashlib.sha256(source.encode()).hexdigest()
            record = c.execute("SELECT digest FROM schema_history WHERE name=%s", (path.name,)).fetchone()
            if record:
                if record["digest"] != digest:
                    raise RuntimeError("历史迁移内容发生变化 " + path.name)
                continue
            c.execute(source)
            c.execute("INSERT INTO schema_history(name,digest) VALUES (%s,%s)", (path.name, digest))
            print("applied", path.name)
        c.execute(
            """INSERT INTO users(tenant_id,department_id,username,password_hash,role)
            VALUES (%s,%s,'admin',%s,'admin') ON CONFLICT(tenant_id,username) DO NOTHING""",
            (tenant, dep, hasher.hash(password)),
        )
    print("migration complete")


if __name__ == "__main__":
    migrate()
