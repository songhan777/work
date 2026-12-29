"""事务发件箱。仅向注入的接收端交付工单批准事件，默认演练不访问外部服务。"""

import sqlite3
import time
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from uuid import uuid4

from .core import Desk

LEASE_SECONDS = 30
MAX_ATTEMPTS = 5


def dispatch_one(desk, send, clock=time.time):
    """跨部门的内部消费者。下游须按 event_id 幂等，send 须设置短于租期的超时。"""
    now, lease = int(clock()), uuid4().hex
    with desk.transaction(write=True) as db:
        row = db.execute("""
            SELECT o.event_id,o.ticket_id,o.attempts,r.tenant,r.dept
            FROM outbox o JOIN tickets t ON o.ticket_id=t.id
            JOIN requests r ON r.id=t.request_id
            WHERE o.state IN ('ready','leased') AND o.available_at<=? AND r.status='approved'
            ORDER BY o.available_at,o.ticket_id LIMIT 1""", (now,)).fetchone()
        if not row:
            return "idle"
        eid, attempts = row["event_id"], row["attempts"] + 1
        if attempts > MAX_ATTEMPTS:
            # 上次进程在最后一次租约内退出。先对账，不能假设传输失败。
            db.execute("UPDATE outbox SET state='parked',lease=NULL WHERE event_id=?", (eid,))
            return "parked"
        db.execute("""UPDATE outbox SET state='leased',attempts=?,lease=?,available_at=?
                      WHERE event_id=?""", (attempts, lease, now + LEASE_SECONDS, eid))
    event = {key: row[key] for key in ("event_id", "ticket_id", "tenant", "dept")}
    # 此时已释放数据库写锁。接收器仅获路由和去重字段，不含用户资料或摘要。
    try:
        receipt = send(event)
        if not isinstance(receipt, str) or not 1 <= len(receipt.strip()) <= 100:
            raise ValueError("缺少回执")
        state, next_time = "delivered", 0
    except (OSError, ValueError):
        receipt = None
        state = "parked" if attempts == MAX_ATTEMPTS else "ready"
        next_time = int(clock()) + 2**attempts
    with desk.transaction(write=True) as db:
        # 若租约已被其他进程接管，不覆盖后到者的处理结果。
        changed = db.execute("""UPDATE outbox SET state=?,lease=NULL,receipt=?,available_at=?
                             WHERE event_id=? AND state='leased' AND lease=?""",
                             (state, receipt, next_time, eid, lease)).rowcount
    return state if changed else "superseded"


def example_sink(path, event):
    """独立 SQLite 文件模拟下游。重复投递读回原编号。"""
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS received(
            event_id TEXT PRIMARY KEY, tenant TEXT, dept TEXT, ticket_id INTEGER, receipt TEXT)""")
        key = (event["event_id"], event["tenant"], event["dept"], event["ticket_id"])
        db.execute("INSERT INTO received VALUES(?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING",
                   (*key, uuid4().hex))
        row = db.execute("""SELECT receipt FROM received WHERE
                         event_id=? AND tenant=? AND dept=? AND ticket_id=?""", key).fetchone()
        if row is None:
            raise ValueError("同一事件标识对应不同的工单，需对账")
        return row[0]


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        path, sink = Path(tmp) / "app.db", Path(tmp) / "sink.db"
        desk = Desk(path)
        desk.setup()
        rid = desk.request("lin", "核对行程单", "delivery-demo")["id"]
        desk.decide("mei", rid, True)

        def lose_receipt(event):
            example_sink(sink, event)
            raise TimeoutError("模拟接收端已写入，但回执丢失")

        print("首次投递后", dispatch_one(desk, lose_receipt, lambda: 100))
        restarted = Desk(path)
        print("重启后重试", dispatch_one(restarted, lambda e: example_sink(sink, e), lambda: 102))
        with closing(sqlite3.connect(sink)) as db:
            print("下游唯一记录数", db.execute("SELECT COUNT(*) FROM received").fetchone()[0])
