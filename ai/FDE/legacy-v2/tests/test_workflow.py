"""持久化投递边界：事务回滚、重复批准、重启、租约和人工对账。"""

import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from app.core import Desk
from app.workflow import MAX_ATTEMPTS, dispatch_one, example_sink


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        d = TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.path, self.sink = Path(d.name) / "primary.db", Path(d.name) / "receiver.db"
        self.desk = Desk(self.path)
        self.desk.setup()
        self.rid = self.desk.request("lin", "行程单", "abc")["id"]

    def test_rejection_and_atomic_commit(self):
        self.desk.decide("mei", self.rid, False)
        self.assertEqual(dispatch_one(self.desk, self.fail), "idle")
        rid = self.desk.request("lin", "发票", "def")["id"]
        with self.desk.transaction(write=True) as db:
            db.execute("""CREATE TRIGGER stop_delivery BEFORE INSERT ON outbox
                          BEGIN SELECT RAISE(ABORT, '模拟发件箱故障'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            self.desk.decide("mei", rid, True)
        self.assertEqual(self.desk.requests("lin")[0]["status"], "pending")
        with self.desk.transaction() as db:
            for table in ["tickets", "outbox"]:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM " + table).fetchone()[0], 0)

    def test_timeout_and_replay(self):
        def drop_receipt(event):
            self.assertEqual(set(event), {"event_id", "tenant", "dept", "ticket_id"})
            example_sink(self.sink, event)
            raise TimeoutError
        for _ in range(2):
            self.desk.decide("mei", self.rid, True)
        self.assertEqual(dispatch_one(self.desk, drop_receipt, lambda: 100), "ready")
        restarted = Desk(self.path)
        self.assertEqual(dispatch_one(restarted, self.fail, lambda: 101), "idle")
        self.assertEqual(dispatch_one(restarted, lambda e: example_sink(self.sink, e), lambda: 102),
                         "delivered")
        self.assertEqual(dispatch_one(restarted, self.fail), "idle")
        with closing(sqlite3.connect(self.sink)) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM received").fetchone()[0], 1)

    def test_expired_lease_cannot_override_receipt(self):
        self.desk.decide("mei", self.rid, True)

        def delayed(_):
            self.assertEqual(dispatch_one(self.desk, self.fail, lambda: 115), "idle")
            self.assertEqual(dispatch_one(self.desk, lambda e: "second", lambda: 131), "delivered")
            return "first"
        self.assertEqual(dispatch_one(self.desk, delayed, lambda: 100), "superseded")
        with self.desk.transaction() as db:
            self.assertEqual(db.execute("SELECT receipt FROM outbox").fetchone()[0], "second")

    def test_exhausted_is_parked(self):
        self.desk.decide("mei", self.rid, True)
        for i in range(MAX_ATTEMPTS):
            state = dispatch_one(self.desk, lambda e: None, lambda: 100 * i)
        self.assertEqual(state, "parked")
        self.assertEqual(dispatch_one(self.desk, self.fail), "idle")
