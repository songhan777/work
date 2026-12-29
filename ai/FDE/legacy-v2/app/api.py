"""HTTP 适配器。使用 python -m uvicorn app.api:app 启动。"""

import logging
import os
import sqlite3
import time
from pathlib import Path
from contextlib import asynccontextmanager
from typing import Annotated
from uuid import uuid4

import jwt
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field

from .core import Desk, Problem, trace_id
from .issue import AUDIENCE, ISSUER, secret
from .local_model import configured
from .retrieval import preview

log = logging.getLogger("uvicorn.error")
auth = HTTPBearer(auto_error=False)


@asynccontextmanager
async def lifespan(app):
    app.state.key = secret()
    app.state.model = configured()
    app.state.desk = Desk(os.environ.get("DB_PATH", "beichen.db"))
    app.state.desk.setup()
    yield


# 使用 openapi.json 查看契约，默认不从 CDN 加载交互脚本。
app = FastAPI(title="北辰制造 · 知识与工单", lifespan=lifespan, docs_url=None, redoc_url=None)


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def console():
    """本地演练控制台。主体和权限仍由后端逐请求确认。"""
    return HTMLResponse(
        Path(__file__).with_name("console.html").read_text(encoding="utf-8"),
        headers={"Content-Security-Policy": (
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
            "connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
        ), "X-Content-Type-Options": "nosniff"},
    )


@app.middleware("http")
async def trace(request: Request, call_next):
    start = time.monotonic()
    token = trace_id.set(uuid4().hex)
    status = 500
    try:
        response = await call_next(request)
        response.headers["X-Trace-Id"] = trace_id.get()
        response.headers["Cache-Control"] = "no-store"
        status = response.status_code
        return response
    finally:
        route = getattr(request.scope.get("route"), "path", "unknown")
        log.info("trace=%s route=%s status=%d ms=%.2f", trace_id.get(), route, status,
                 (time.monotonic() - start) * 1000)
        trace_id.reset(token)


@app.exception_handler(Problem)
async def problem(request, exc):
    return JSONResponse({"detail": str(exc)}, status_code=exc.status)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    # 禁止在错误响应中回显完整输入。
    return JSONResponse({"detail": "字段格式错误，请对照 /openapi.json"}, status_code=422)


@app.exception_handler(sqlite3.OperationalError)
async def database_error(request, exc):
    return JSONResponse({"detail": "存储暂不可用"}, status_code=503)


def identity(request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(auth)):
    try:
        if credentials and credentials.scheme.lower() == "bearer":
            claims = jwt.decode(credentials.credentials, request.app.state.key,
                                algorithms=["HS256"], audience=AUDIENCE, issuer=ISSUER,
                                options={"require": ["exp", "iat", "sub", "iss", "aud"]})
            return claims["sub"]
    except jwt.InvalidTokenError:
        pass
    raise Problem(401, "请提供有效的实验令牌")


User = Annotated[str, Depends(identity)]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Document(Body):
    title: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=20000)


class Preview(Body):
    question: str = Field(min_length=1, max_length=500)


class Question(Preview):
    session_id: str | None = Field(default=None, pattern="^[a-f0-9]{32}$")


class Draft(Body):
    summary: str = Field(min_length=1, max_length=200)
    key: str = Field(min_length=1, max_length=64)


class Feedback(Body):
    turn_id: int = Field(ge=1, le=2**63 - 1)
    helpful: bool


@app.get("/health")
def health():
    with app.state.desk.transaction() as db:
        db.execute("SELECT 1 FROM users LIMIT 1")
    return {"status": "ok"}


@app.get("/me")
def profile(uid: User):
    with app.state.desk.as_user(uid, write=False) as (_, user):
        return dict(user)


@app.post("/documents")
def upload(body: Document, uid: User):
    return app.state.desk.upload(uid, body.title, body.text)


@app.post("/ask")
def ask(body: Question, uid: User):
    return app.state.desk.ask(uid, body.question, body.session_id)


@app.post("/assist")
def assist(body: Preview, uid: User):
    return preview(app.state.desk, uid, body.question, app.state.model)


@app.post("/feedback")
def feedback(body: Feedback, uid: User):
    return app.state.desk.feedback(uid, body.turn_id, body.helpful)


@app.post("/requests")
def propose(body: Draft, uid: User):
    return app.state.desk.request(uid, body.summary, body.key)


@app.get("/requests")
def review(uid: User):
    return app.state.desk.requests(uid)


def check_id(value):
    if not 0 < value < 2**63:
        raise Problem(422, "申请编号超出范围")
    return value


@app.post("/requests/{id}/approve")
def approve(id: int, uid: User):
    return app.state.desk.decide(uid, check_id(id), True)


@app.post("/requests/{id}/reject")
def reject(id: int, uid: User):
    return app.state.desk.decide(uid, check_id(id), False)


@app.get("/metrics")
def metrics(uid: User):
    return app.state.desk.metrics(uid)
