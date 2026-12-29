"""数据库事务、服务配置与缓存。令牌和连接串不进入日志。"""

import datetime
import json
import os
from contextvars import ContextVar
from decimal import Decimal

import redis
from argon2 import PasswordHasher
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

hasher = PasswordHasher(time_cost=3, memory_cost=32768, parallelism=2)
NAME = r"^[a-z0-9_-]{3,40}$"
trace_id = ContextVar("request_id", default=None)


def secret(name, n=16):
    value = os.environ.get(name, "")
    if len(value) < n or not value.strip():
        raise RuntimeError(f"请设置 {name}（至少 {n} 字符）")
    return value


def validate():
    if os.getenv("APP_ENV", "development") not in ("test", "development", "production"):
        raise RuntimeError("APP_ENV 不支持")
    mode = os.environ.get("MODEL_PROVIDER", "extractive")
    if mode not in ("openai", "ollama", "extractive"):
        raise RuntimeError("MODEL_PROVIDER 不支持")
    if os.getenv("APP_ENV") == "production" and mode == "extractive":
        raise RuntimeError("生产环境需显式配置真实模型")
    if mode != "extractive":
        for field in ("MODEL_BASE_URL", "CHAT_MODEL", "EMBED_MODEL"):
            secret(field, 1)
    if not 1 <= int(os.getenv("EMBED_DIM", "768")) <= 16000:
        raise RuntimeError("EMBED_DIM 超出范围")
    index = os.getenv("VECTOR_INDEX", "exact")
    if index not in ("exact", "hnsw") or (index == "hnsw" and int(os.getenv("EMBED_DIM", "768")) > 2000):
        raise RuntimeError("请检查 VECTOR_INDEX 与向量维度")
    for k in ("CHAT_INPUT_PRICE", "CHAT_OUTPUT_PRICE"):
        d = Decimal(os.getenv(k, "0"))
        if not d.is_finite() or not 0 <= d <= 1000000:
            raise RuntimeError(k + " 配置无效")


def options(elevated=False):
    return dict(
        host=os.environ["PGHOST"],
        port=int(os.getenv("PGPORT", "5432")),
        dbname=os.environ["PGDATABASE"],
        user=os.environ["POSTGRES_USER" if elevated else "PGUSER"],
        password=secret("POSTGRES_PASSWORD" if elevated else "PGPASSWORD"),
        connect_timeout=5,
        row_factory=dict_row,
        options="-c statement_timeout=30000 -c idle_in_transaction_session_timeout=180000 -c timezone=GMT",
    )


def pool():
    return ConnectionPool(
        kwargs=options(),
        min_size=1,
        max_size=10,
        open=False,
        timeout=5,
        check=ConnectionPool.check_connection,
    )


def cache():
    return redis.Redis(
        host=os.environ["REDIS_HOST"],
        port=int(os.getenv("REDIS_PORT", "6379")),
        password=secret("REDIS_PASSWORD"),
        decode_responses=True,
        socket_timeout=2,
        socket_connect_timeout=2,
        retry=redis.retry.Retry(redis.backoff.NoBackoff(), 0),
    )


def scope(c, u):
    c.execute(
        "SELECT set_config('app.tenant',%s,true),set_config('app.department',%s,true)",
        (u["tenant_id"], u["department_id"]),
    )


def audit(c, u, action, target=None):
    c.execute(
        "INSERT INTO audit(tenant_id,department_id,username,action,object_id,trace_id) VALUES (%s,%s,%s,%s,%s,%s)",
        (u["tenant_id"], u["department_id"], u["username"], action, target, trace_id.get()),
    )


def log(event, **fields):
    print(
        json.dumps(
            dict(time=datetime.datetime.now(datetime.UTC).isoformat(), event=event, **fields),
            ensure_ascii=False,
        ),
        flush=True,
    )
