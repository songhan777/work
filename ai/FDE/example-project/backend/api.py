"""应用入口。公网侧仅代理 /api/，内部指标留在容器网络。"""

import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

import psycopg
import redis
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from prometheus_client import (
    CONTENT_TYPE_LATEST,
    Counter,
    Gauge,
    Histogram,
    generate_latest,
)
from psycopg_pool import PoolTimeout

from . import auth, business, chat, db, models
from .worker import PULSE

count = Counter("fde_http_requests", "HTTP requests", ["route", "status", "method"])
latency = Histogram("fde_http_seconds", "Time to HTTP headers", ["route"])
age = Gauge("fde_worker_age_seconds", "Seconds since worker pulse")
depth = Gauge("fde_queue_depth", "Unfinished work", ["kind"])


@asynccontextmanager
async def lifespan(app):
    db.validate()
    models.settings()
    state = app.state
    state.secret = db.secret("JWT_SECRET", 32)
    state.pool = db.pool()
    state.cache = db.cache()
    state.pool.open(wait=True)
    try:
        yield
    finally:
        state.pool.close()
        state.cache.close()


app = FastAPI(
    title="北辰制造 · 企业知识与工单",
    version="3.0.0",
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url="/api/openapi.json",
)
for module in (auth, business, chat):
    app.include_router(module.router)


@app.middleware("http")
async def trace(request: Request, call_next):
    start = time.monotonic()
    trace = uuid.uuid4().hex
    db.trace_id.set(trace)
    size = request.headers.get("content-length", "0")
    bound = 6 * 1024**2 if request.url.path == "/api/documents" else 65536
    if not size.isdigit() or len(size) > 10 or int(size) > bound:
        return JSONResponse({"detail": "请求过大"}, status_code=413)
    if request.method in ("POST", "PUT", "PATCH") and "transfer-encoding" in request.headers:
        return JSONResponse({"detail": "请提供固定长度的请求体"}, 411)
    if any(
        part.isdigit() and (len(part) > 19 or int(part) > 2**63 - 1)
        for part in request.url.path.split("/")
        if part.isascii()
    ):
        return JSONResponse({"detail": "编号过大"}, 422)
    try:
        res = await call_next(request)
    except Exception as exc:
        db.log("unhandled", reason=type(exc).__name__, trace=trace)
        res = JSONResponse({"detail": "处理失败，请按追踪编号联系管理员"}, status_code=500)
    route = getattr(request.scope.get("route"), "path", "static")
    elapsed = time.monotonic() - start
    count.labels(route, str(res.status_code), request.method).inc()
    latency.labels(route).observe(elapsed)
    res.headers.update(
        {"X-Trace-Id": trace, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"}
    )
    if route not in ("/api/ready", "/api/health", "/internal/metrics"):
        db.log("http", trace=trace, route=route, status=res.status_code, ms=round(elapsed * 1000, 1))
    return res


@app.exception_handler(RequestValidationError)
def bad_input(request, ex):
    return JSONResponse({"detail": "请求格式错误，请检查输入字段"}, 422)


def unavailable(request, ex):
    db.log("dependency_error", reason=type(ex).__name__)
    if isinstance(ex, models.ModelError):
        chat.errors.inc()
        return JSONResponse({"detail": "模型或向量服务暂时不可用，请联系管理员"}, 503)
    return JSONResponse({"detail": "存储或缓存服务暂时不可用"}, 503)


for err in (psycopg.Error, PoolTimeout, redis.RedisError, models.ModelError):
    app.add_exception_handler(err, unavailable)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/ready")
def ready():
    with app.state.pool.connection() as c:
        c.execute("SELECT id FROM users LIMIT 1")
    app.state.cache.ping()
    return {"status": "ok"}


@app.get("/internal/metrics", include_in_schema=False)
def metrics():
    age.set(max(0, time.time() - float(app.state.cache.get(PULSE) or 0)))
    with app.state.pool.connection() as c:
        depth.labels("documents").set(
            c.execute(
                "SELECT count(*) AS n FROM documents WHERE status IN ('queued','processing')"
            ).fetchone()["n"]
        )
        depth.labels("outbox").set(
            c.execute(
                "SELECT count(*) AS n FROM outbox WHERE state IN ('ready','leased','parked')"
            ).fetchone()["n"]
        )
    return Response(generate_latest(), headers={"Content-Type": CONTENT_TYPE_LATEST})


assets = Path(__file__).resolve().parents[1] / "frontend"
if assets.is_dir():
    app.mount("/", StaticFiles(directory=assets, html=True), name="local")
