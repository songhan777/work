"""SSE 增量是草稿。只有引用、会话、登录状态复验通过后才存入历史并发送 done。"""

import json
import os
import time
from decimal import Decimal

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from prometheus_client import Counter
from psycopg.types.json import Jsonb
from pydantic import Field

from . import db, models, rag
from .auth import Body, User, fail, limit
from .business import pair

router = APIRouter(prefix="/api")
errors = Counter("fde_model_errors", "Failed chat or model operations")


class Question(Body):
    question: str = Field(min_length=1, max_length=1000)
    session_id: int | None = Field(default=None, ge=1, le=2**63 - 1)


class Feedback(Body):
    turn_id: int = Field(ge=1, le=2**63 - 1)
    helpful: bool


@router.get("/sessions")
def sessions(request: Request, u: User):
    with request.app.state.pool.connection() as c:
        return c.execute(
            """SELECT id,title,created_at FROM sessions WHERE owner=%s AND tenant_id=%s AND department_id=%s
                ORDER BY id DESC LIMIT 100""",
            (u["id"], *pair(u)),
        ).fetchall()


def read(c, u, sid, n):
    if not c.execute(
        "SELECT id FROM sessions WHERE id=%s AND owner=%s AND tenant_id=%s AND department_id=%s",
        (sid, u["id"], *pair(u)),
    ).fetchone():
        fail(404, "会话不存在")
    rows = c.execute(
        """SELECT id,question,answer,sources,model,mode,helpful,created_at FROM turns
               WHERE session_id=%s ORDER BY id DESC LIMIT %s""",
        (sid, n),
    ).fetchall()
    ids = list({s["document_id"] for r in rows for s in r["sources"]})
    active = {
        r["id"]
        for r in c.execute(
            """SELECT id FROM documents WHERE id=ANY(%s::bigint[]) AND status='ready'
            AND tenant_id=%s AND department_id=%s""",
            (ids, *pair(u)),
        )
    }
    for r in rows:
        if any(s["document_id"] not in active for s in r["sources"]):
            r.update(sources=[], answer="引用已失效，请重新提问。", mode="expired")
    return rows[::-1]


@router.get("/sessions/{id}")
def history(id: int, request: Request, u: User):
    with request.app.state.pool.connection() as c:
        return read(c, u, id, 100)


@router.post("/feedback")
def feedback(body: Feedback, request: Request, u: User):
    with request.app.state.pool.connection() as c:
        row = c.execute(
            """UPDATE turns t SET helpful=%s FROM sessions s WHERE t.session_id=s.id AND t.id=%s
             AND s.owner=%s AND s.tenant_id=%s AND s.department_id=%s RETURNING t.id""",
            (body.helpful, body.turn_id, u["id"], *pair(u)),
        ).fetchone()
        if not row:
            fail(404, "该对话不可用")
        db.audit(c, u, "feedback", body.turn_id)
        return {"ok": True}


def recheck(state, c, u, sources):
    if state.cache.get(u["key"]) != str(u["id"]):
        fail(401, "登录已失效")
    if not c.execute(
        """SELECT id FROM users WHERE id=%s AND epoch=%s AND tenant_id=%s AND department_id=%s
               AND active FOR SHARE""",
        (u["id"], u["epoch"], *pair(u)),
    ).fetchone():
        fail(409, "账号已变更")
    ids = list({s["document_id"] for s in sources})
    if ids:
        valid = c.execute(
            """SELECT id FROM documents WHERE id=ANY(%s::bigint[]) AND tenant_id=%s AND department_id=%s
                    AND status='ready' ORDER BY id FOR SHARE""",
            (ids, *pair(u)),
        ).fetchall()
        if len(valid) != len(ids):
            fail(409, "引用已变更，请重新提问")


def sse(obj):
    return "data: " + json.dumps(obj, ensure_ascii=False, allow_nan=False) + "\n\n"


def stream(state, u, sid, question, sources, history):
    try:
        pieces = []
        usage = None
        last = 0
        with state.pool.connection() as c:
            recheck(state, c, u, sources)
        for part in models.generate(question, sources, history):
            if "delta" not in part:
                usage = part
                continue
            if time.monotonic() - last >= 0.5:
                with state.pool.connection() as c:
                    recheck(state, c, u, sources)
                last = time.monotonic()
            pieces.append(part["delta"])
            yield sse(part)
        answer = "".join(pieces).strip()
        if not answer or not usage:
            raise ValueError("incomplete")
        if usage["mode"] == "source_review":
            answer = "模型未提供可核对的完整答复，请查阅以下原文。\n" + "\n".join(
                f"[{i}] {s['quote']}" for i, s in enumerate(sources[:5], 1)
            )
        price = (
            sum(
                Decimal(os.getenv("CHAT_" + k.upper() + "_PRICE", "0")) * usage[k + "_tokens"]
                for k in ("input", "output")
            )
            / 1000000
        )
        with state.pool.connection() as c:
            recheck(state, c, u, sources)
            if not sid:
                sid = c.execute(
                    "INSERT INTO sessions(tenant_id,department_id,owner,title) VALUES(%s,%s,%s,%s) RETURNING id",
                    (*pair(u), u["id"], question[:48]),
                ).fetchone()["id"]
            turn = c.execute(
                """INSERT INTO turns(session_id,question,answer,sources,model,mode,input_tokens,output_tokens,cost)
              VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id""",
                (
                    sid,
                    question,
                    answer,
                    Jsonb(sources),
                    usage["model"],
                    usage["mode"],
                    usage["input_tokens"],
                    usage["output_tokens"],
                    price,
                ),
            ).fetchone()["id"]
            db.audit(c, u, "chat_" + usage["mode"], turn)
        yield sse(dict(done=True, turn_id=turn, session_id=sid, sources=sources, answer=answer, **usage))
    except Exception as ex:
        errors.inc()
        db.log("chat_aborted", reason=type(ex).__name__)
        yield sse(dict(error="生成未完成或授权已变化，本轮草稿已作废。"))


@router.post("/chat")
def chat(body: Question, request: Request, u: User):
    state = request.app.state
    limit(state.cache, "chat:" + str(u["id"]), 30)
    question = body.question.strip()
    if not question or "\0" in question:
        fail(422, "请输入有效的问题")
    with state.pool.connection() as c:
        db.scope(c, u)
        rows = read(c, u, body.session_id, 6) if body.session_id else []
        recent = [{"question": x["question"], "answer": ""} for x in rows if x["mode"] != "expired"]
        sources = rag.search(c, *pair(u), rag.rewrite(question, recent), state.cache)
    return StreamingResponse(
        stream(state, u, body.session_id, question, sources, recent),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-store"},
    )
