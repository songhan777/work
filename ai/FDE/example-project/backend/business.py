"""限制业务范围。模型无权创建账号、签字或确认下游回执。"""

import json
import os
import uuid
from pathlib import Path

from fastapi import APIRouter, File, Form, Request, UploadFile
from pydantic import Field
from redis.exceptions import RedisError

from . import db, extract, models
from .auth import Body, User, access, fail, limit
from .worker import WAKE

router = APIRouter(prefix="/api")


def pair(u):
    return u["tenant_id"], u["department_id"]


def wake(state):
    try:
        with state.cache.pipeline() as p:
            p.lpush(WAKE, "1").ltrim(WAKE, 0, 99).expire(WAKE, 60).execute()
    except RedisError:
        pass  # PostgreSQL 轮询仍会处理已提交任务


class Draft(Body):
    summary: str = Field(min_length=1, max_length=500)
    key: str = Field(min_length=1, max_length=100)


@router.get("/documents")
def documents(request: Request, u: User):
    with request.app.state.pool.connection() as c:
        return c.execute(
            """SELECT id,title,version,status,created_at,chunk_count,error FROM documents
          WHERE tenant_id=%s AND department_id=%s ORDER BY id DESC LIMIT 500""",
            pair(u),
        ).fetchall()


def enqueue(c, u, title, name, raw):
    lock = json.dumps([*pair(u), title])
    c.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))", (lock,))
    version = c.execute(
        """SELECT coalesce(max(version),0)+1 AS n FROM documents
        WHERE tenant_id=%s AND department_id=%s AND title=%s""",
        (*pair(u), title),
    ).fetchone()["n"]
    row = c.execute(
        """INSERT INTO documents(tenant_id,department_id,title,filename,payload,version,created_by)
        VALUES(%s,%s,%s,%s,%s,%s,%s) RETURNING id,version,status""",
        (*pair(u), title, name, raw, version, u["id"]),
    ).fetchone()
    db.audit(c, u, "upload", row["id"])
    return row


@router.post("/documents", status_code=202)
def upload(
    request: Request, u: User, title: str = Form(min_length=1, max_length=100), file: UploadFile = File()
):
    access(u)
    limit(request.app.state.cache, "upload:" + str(u["id"]), 20)
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in (".txt", ".md", ".docx", ".pdf"):
        fail(415, "仅允许 txt、md、docx、pdf")
    data = file.file.read(extract.MAX_BYTES + 1)
    if len(data) > extract.MAX_BYTES:
        fail(413, "最大 5 MiB")
    if not data or not title.strip() or "\0" in title:
        fail(422, "标题和内容不能为空")
    with request.app.state.pool.connection() as c:
        row = enqueue(c, u, title.strip(), "source" + suffix, data)
    wake(request.app.state)
    return row


@router.delete("/documents/{id}")
def withdraw(id: int, request: Request, u: User):
    access(u)
    with request.app.state.pool.connection() as c:
        row = c.execute(
            """UPDATE documents SET status='retired',payload=NULL,error=NULL,lease=NULL WHERE id=%s
           AND tenant_id=%s AND department_id=%s RETURNING id,status""",
            (id, *pair(u)),
        ).fetchone()
        if not row:
            fail(404, "找不到该版本")
        db.audit(c, u, "withdraw", id)
        return row


@router.post("/requests")
def submit(body: Draft, request: Request, u: User):
    if not body.summary.strip() or not body.key.strip() or "\0" in body.summary + body.key:
        fail(422, "请填写摘要及请求标识")
    with request.app.state.pool.connection() as c:
        row = c.execute(
            """INSERT INTO requests(tenant_id,department_id,owner,summary,idem)
             VALUES(%s,%s,%s,%s,%s) ON CONFLICT(owner,idem) DO NOTHING RETURNING id,status,summary""",
            (*pair(u), u["id"], body.summary.strip(), body.key),
        ).fetchone()
        if not row:
            row = c.execute(
                "SELECT id,status,summary FROM requests WHERE owner=%s AND idem=%s", (u["id"], body.key)
            ).fetchone()
            if row["summary"] != body.summary.strip():
                fail(409, "幂等标识已用于不同内容")
        else:
            db.audit(c, u, "submit", row["id"])
        return row


@router.get("/requests")
def requests(request: Request, u: User):
    with request.app.state.pool.connection() as c:
        return c.execute(
            """SELECT r.id,users.username,r.summary,r.status,o.state AS delivery,r.created_at
          FROM requests r JOIN users ON users.id=r.owner LEFT JOIN outbox o ON o.request_id=r.id
          WHERE r.tenant_id=%s AND r.department_id=%s AND (r.owner=%s OR %s)
          ORDER BY r.id DESC LIMIT 500""",
            (*pair(u), u["id"], u["role"] != "member"),
        ).fetchall()


def decide(state, u, id, status):
    access(u)
    with state.pool.connection() as c:
        row = c.execute(
            """SELECT id,status,owner FROM requests WHERE id=%s AND tenant_id=%s AND department_id=%s
                         FOR UPDATE""",
            (id, *pair(u)),
        ).fetchone()
        if not row:
            fail(404, "未找到申请")
        if row["owner"] == u["id"]:
            fail(403, "不允许自审")
        if row["status"] == status:
            return {"id": id, "status": status}
        if row["status"] != "pending":
            fail(409, "该申请已有最终决定")
        c.execute("UPDATE requests SET status=%s,reviewer=%s WHERE id=%s", (status, u["id"], id))
        if status == "approved":
            c.execute(
                "INSERT INTO outbox(event_id,request_id,state) VALUES(%s,%s,%s)",
                (uuid.uuid4(), id, "ready" if os.getenv("WEBHOOK_URL") else "disabled"),
            )
        db.audit(c, u, status, id)
    wake(state)
    return {"id": id, "status": status}


@router.post("/requests/{id}/approve")
def approve(id: int, request: Request, u: User):
    return decide(request.app.state, u, id, "approved")


@router.post("/requests/{id}/reject")
def reject(id: int, request: Request, u: User):
    return decide(request.app.state, u, id, "rejected")


@router.get("/stats")
def stats(request: Request, u: User):
    with request.app.state.pool.connection() as c:
        s = c.execute(
            """SELECT count(*) AS questions,count(*) FILTER(WHERE helpful) AS positive,
          count(*) FILTER(WHERE NOT helpful) AS negative,coalesce(sum(input_tokens),0) AS input_tokens,
          coalesce(sum(output_tokens),0) AS output_tokens,coalesce(sum(cost),0)::float8 AS cost
          FROM turns t JOIN sessions s ON s.id=t.session_id WHERE s.tenant_id=%s AND s.department_id=%s""",
            pair(u),
        ).fetchone()
        s["pending"] = c.execute(
            """SELECT count(*) AS n FROM requests WHERE tenant_id=%s AND department_id=%s
                     AND status='pending' AND (owner=%s OR %s)""",
            (*pair(u), u["id"], u["role"] != "member"),
        ).fetchone()["n"]
        s["documents"] = c.execute(
            "SELECT count(*) AS n FROM documents WHERE tenant_id=%s AND department_id=%s AND status='ready'",
            pair(u),
        ).fetchone()["n"]
        s.update(
            model=os.getenv("CHAT_MODEL") or "none", provider=os.getenv("MODEL_PROVIDER", "extractive")
        )
        return s


@router.get("/audit")
def events(request: Request, u: User):
    access(u, True)
    with request.app.state.pool.connection() as c:
        return c.execute(
            """SELECT id,username,department_id,action,object_id,trace_id,created_at FROM audit
            WHERE tenant_id=%s ORDER BY id DESC LIMIT 200""",
            (u["tenant_id"],),
        ).fetchall()


@router.post("/models/probe")
def probe(request: Request, u: User):
    access(u, True)
    limit(request.app.state.cache, "probe:" + str(u["id"]), 3)
    with request.app.state.pool.connection() as c:
        db.audit(c, u, "probe")
    return models.probe()
