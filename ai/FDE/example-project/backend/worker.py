"""可横向运行的文档/工单消费者。Redis 只负责唤醒，Postgres 是持久队列。"""

import json
import os
import signal
import sys
import threading
import time
import uuid
from urllib.parse import urlsplit

import httpx
from redis.exceptions import RedisError

from . import db, extract, models, rag

stop = threading.Event()
PULSE = "bc:v3:worker"
WAKE = "bc:v3:wake"


def pulse(cache):
    while not stop.is_set():
        try:
            cache.set(PULSE, int(time.time()), ex=40)
        except RedisError:
            pass
        stop.wait(8)


def claim(pool, kind):
    specs = {
        "doc": ("documents", "id", "status", "queued", "processing"),
        "event": ("outbox", "event_id", "state", "ready", "leased"),
    }
    table, key, col, pending, running = specs[kind]
    lease = uuid.uuid4()
    with pool.connection() as c:
        row = c.execute(
            f"""SELECT * FROM {table} WHERE {col} IN (%s,%s) AND available_at<=now()
          ORDER BY available_at,{key} FOR UPDATE SKIP LOCKED LIMIT 1""",
            (pending, running),
        ).fetchone()
        if not row:
            return None
        if row["attempts"] >= 5:
            c.execute(
                f"UPDATE {table} SET {col}=%s,lease=NULL WHERE {key}=%s",
                ("failed" if kind == "doc" else "parked", row[key]),
            )
            return None
        seconds = 1800 if kind == "doc" else 60
        return c.execute(
            f"""UPDATE {table} SET {col}=%s,lease=%s,attempts=attempts+1,
             available_at=now()+%s*interval '1 second' WHERE {key}=%s RETURNING *""",
            (running, lease, seconds, row[key]),
        ).fetchone()


def index(pool, cache, row):
    parts = rag.prepare(
        extract.extract(row["filename"], bytes(row["payload"])),
        row["tenant_id"],
        row["department_id"],
        cache,
    )
    if not parts:
        raise ValueError("没有正文")
    with pool.connection() as c:
        db.scope(c, row)
        lock = json.dumps([row["tenant_id"], row["department_id"], row["title"]])
        c.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))", (lock,))
        valid = c.execute(
            "SELECT id FROM documents WHERE id=%s AND lease=%s AND status='processing' FOR UPDATE",
            (row["id"], row["lease"]),
        ).fetchone()
        if not valid:
            return
        newer = c.execute(
            """SELECT id FROM documents WHERE tenant_id=%s AND department_id=%s AND title=%s
                    AND version>%s AND status NOT IN ('failed') LIMIT 1""",
            (row["tenant_id"], row["department_id"], row["title"], row["version"]),
        ).fetchone()
        if not newer:
            with c.cursor() as cur:
                cur.executemany(
                    """INSERT INTO chunks(tenant_id,department_id,document_id,ordinal,content,tokens,embedding,embedding_model)
                    VALUES(%s,%s,%s,%s,%s,%s,%s::vector,%s)""",
                    [
                        (
                            row["tenant_id"],
                            row["department_id"],
                            row["id"],
                            n,
                            p["content"],
                            p["tokens"],
                            json.dumps(p["embedding"], allow_nan=False)
                            if p["embedding"] is not None
                            else None,
                            p["embedding_model"],
                        )
                        for n, p in enumerate(parts, 1)
                    ],
                )
            c.execute(
                """UPDATE documents SET status='retired' WHERE tenant_id=%s AND department_id=%s AND title=%s
                 AND status='ready' AND version<%s""",
                (row["tenant_id"], row["department_id"], row["title"], row["version"]),
            )
        c.execute(
            "UPDATE documents SET status=%s,chunk_count=%s,lease=NULL,error=NULL,payload=NULL WHERE id=%s",
            ("retired" if newer else "ready", 0 if newer else len(parts), row["id"]),
        )
        db.audit(c, dict(row, username="worker"), "superseded" if newer else "indexed", row["id"])


def send(pool, row):
    url = os.getenv("WEBHOOK_URL", "")
    u = urlsplit(url)
    if (
        not u.hostname
        or u.username
        or u.password
        or u.scheme != "https"
        and not (os.environ.get("APP_ENV") == "test" and u.hostname == "127.0.0.1" and u.scheme == "http")
    ):
        raise ValueError("需要 HTTPS 回执地址")
    with pool.connection() as c:
        item = c.execute(
            "SELECT tenant_id,department_id,id AS request_id FROM requests WHERE id=%s AND status='approved'",
            (row["request_id"],),
        ).fetchone()
    if not item:
        raise ValueError("未批准")
    item["event_id"] = str(row["event_id"])
    with httpx.Client(timeout=10, trust_env=False, follow_redirects=False) as client:
        result = client.post(
            url,
            json=item,
            headers={
                "Authorization": "Bearer " + db.secret("WEBHOOK_TOKEN"),
                "Idempotency-Key": item["event_id"],
            },
        )
        result.raise_for_status()
        receipt = result.json().get("receipt")
        if not isinstance(receipt, str) or not receipt.strip() or len(receipt) > 120:
            raise ValueError("无回执")
    with pool.connection() as c:
        changed = c.execute(
            """UPDATE outbox SET state='delivered',lease=NULL,receipt=%s
              WHERE event_id=%s AND lease=%s RETURNING request_id""",
            (receipt, row["event_id"], row["lease"]),
        ).fetchone()
        if changed:
            db.audit(c, dict(item, username="worker"), "delivered", row["request_id"])


def work(pool, cache, kind):
    row = claim(pool, kind)
    if not row:
        return False
    try:
        if kind == "doc":
            index(pool, cache, row)
        else:
            send(pool, row)
    except Exception as e:
        problem = type(e).__name__
        db.log("job_error", kind=kind, reason=problem, attempt=row["attempts"])
        delay = 2 ** row["attempts"]
        with pool.connection() as c:
            if kind == "doc":
                failed = row["attempts"] >= 5 or isinstance(e, (extract.ExtractionError, ValueError))
                detail = (
                    "无法读取此文档，请检查格式和正文"
                    if isinstance(e, ValueError)
                    else "处理暂时失败，请核对模型与服务状态"
                )
                c.execute(
                    """UPDATE documents SET status=%s,error=%s,lease=NULL,available_at=now()+%s*interval '1 second'
                   WHERE id=%s AND lease=%s""",
                    ("failed" if failed else "queued", detail, delay, row["id"], row["lease"]),
                )
            else:
                c.execute(
                    """UPDATE outbox SET state=%s,lease=NULL,available_at=now()+%s*interval '1 second'
                   WHERE event_id=%s AND lease=%s""",
                    ("parked" if row["attempts"] >= 5 else "ready", delay, row["event_id"], row["lease"]),
                )
    return True


def main():
    db.validate()
    models.settings()
    if os.getenv("WEBHOOK_URL"):
        db.secret("WEBHOOK_TOKEN")
        address = urlsplit(os.environ["WEBHOOK_URL"])
        if (
            not address.hostname
            or address.username
            or address.password
            or (
                address.scheme != "https"
                and not (
                    os.environ.get("APP_ENV") == "test"
                    and address.hostname == "127.0.0.1"
                    and address.scheme == "http"
                )
            )
        ):
            raise RuntimeError("WEBHOOK_URL 需要受信任的 HTTPS 地址")
    cache = db.cache()
    if "--check" in sys.argv:
        sys.exit(0 if time.time() - float(cache.get(PULSE) or 0) < 36 else 1)
    signal.signal(signal.SIGTERM, lambda *_: stop.set())
    signal.signal(signal.SIGINT, lambda *_: stop.set())
    pool = db.pool()
    pool.open(wait=True)
    threading.Thread(target=pulse, args=(cache,), daemon=True).start()
    try:
        while not stop.is_set():
            try:
                active = work(pool, cache, "event")
                active = work(pool, cache, "doc") or active
                if not active:
                    try:
                        cache.blpop(WAKE, timeout=1)
                    except RedisError:
                        stop.wait(1)
            except Exception as e:
                db.log("poll_error", reason=type(e).__name__)
                stop.wait(2)
    finally:
        stop.set()
        pool.close()
        cache.close()


if __name__ == "__main__":
    main()
