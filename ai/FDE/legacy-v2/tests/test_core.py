"""所有用例都使用隔离的临时库，无网络、无共享状态。"""

import sqlite3
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory

from app.core import ABSTAIN, Desk, Problem, split_text

QUESTION = "差旅报销需要哪些材料？"


class CoreTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.desk = Desk(Path(tmp.name) / "test.db")
        self.desk.setup()

    def test_agent_only_submits_confirmed_proposals(self):
        from app.agent import dispatch, propose_with_model
        from unittest.mock import Mock
        from types import SimpleNamespace
        client = Mock()
        proposal = '{"summary":"请核实"}'
        call = SimpleNamespace(type="function_call", name="propose_ticket", arguments=proposal)
        reply = client.responses.create.return_value
        reply.status, reply.output = "completed", [call]
        name, args = propose_with_model(client, "example", "请转人工核实")
        self.assertEqual(dispatch(self.desk, "lin", name, args)["status"], "confirmation_required")
        dispatch(self.desk, "lin", name, args, confirmed_summary="其他摘要", request_key="1")
        self.assertFalse(self.desk.requests("lin"))
        created = dispatch(self.desk, "lin", name, args, confirmed_summary="请核实", request_key="1")
        self.assertEqual(created["status"], "pending")
        self.assertIsNone(self.desk.requests("lin")[0]["ticket_id"])
        with self.assertRaises(Problem):
            dispatch(self.desk, "lin", "approve", '{"id":1}')
        with self.assertRaises(Problem):
            dispatch(self.desk, "lin", name, '{"summary":"请核实","uid":"mei"}')
        reply.output = [call, call]
        self.assertIsNone(propose_with_model(client, "example", "请核实"))
        reply.status, reply.output = "incomplete", [call]
        self.assertIsNone(propose_with_model(client, "example", "请核实"))

    def test_retrieval_and_history(self):
        first = self.desk.ask("lin", QUESTION)
        self.assertEqual(first["answer"], "差旅报销需要发票、行程单和审批单。")
        self.assertEqual(first["sources"], [
            {"document_id": 1, "title": "差旅报销办法", "version": 1, "chunk": 1}])
        follow = self.desk.ask("lin", "那返程后何时提交？", first["session_id"])
        self.assertIn("十个工作日", follow["answer"])
        self.assertEqual(follow["sources"][0]["chunk"], 2)
        self.assertEqual(self.desk.ask("lin", "没见过的主题")["answer"], ABSTAIN)

    def test_scope_fails_closed(self):
        with self.desk.transaction(write=True) as db:
            db.execute("INSERT INTO users VALUES('guest','other','finance','reviewer')")
        self.assertEqual(self.desk.ask("bo", QUESTION)["sources"], [])
        self.assertEqual(self.desk.ask("guest", QUESTION)["sources"], [])
        self.assertEqual(self.desk.ask("lin", "客户拜访计划")["sources"], [])
        req = self.desk.request("lin", "请协助", "1")
        with self.assertRaises(Problem):
            self.desk.decide("guest", req["id"], True)
        self.assertEqual(self.desk.requests("bo"), [])
        with self.assertRaises(Problem):
            self.desk.upload("lin", "标题", "文本")
        with self.assertRaises(Problem):
            self.desk.ask("未知人员", QUESTION)

    def test_only_owner_may_continue_or_rate(self):
        r = self.desk.ask("lin", QUESTION)
        for person in ("mei", "bo"):
            with self.assertRaises(Problem):
                self.desk.ask(person, QUESTION, r["session_id"])
            with self.assertRaises(Problem):
                self.desk.feedback(person, r["turn_id"], False)
        self.desk.feedback("lin", r["turn_id"], False)
        self.desk.feedback("lin", r["turn_id"], True)
        with self.desk.transaction() as db:
            self.assertEqual(db.execute("SELECT SUM(helpful) FROM feedback").fetchone()[0], 1)
        # 即使仍持有原会话 ID，调岗后也不能继续读取旧部门的会话。
        with self.desk.transaction(write=True) as db:
            db.execute("UPDATE users SET dept='sales' WHERE id='lin'")
        with self.assertRaises(Problem):
            self.desk.ask("lin", QUESTION, r["session_id"])
        self.assertEqual(self.desk.ask("lin", QUESTION)["sources"], [])

    def test_publish_replaces_evidence(self):
        old = self.desk.ask("lin", QUESTION)
        doc = self.desk.upload("mei", "差旅报销办法", "差旅报销需要电子票据。")
        self.assertEqual(doc["version"], 2)
        self.assertEqual(self.desk.ask("lin", QUESTION)["answer"], "差旅报销需要电子票据。")
        follow = self.desk.ask("lin", "那返程后何时提交？", old["session_id"])
        self.assertEqual(follow["sources"], [])

    def test_reject_cannot_be_reversed(self):
        req = self.desk.request("lin", "咨询", "demo")
        self.assertEqual(req, self.desk.request("lin", "咨询", "demo"))
        with self.assertRaises(Problem):
            self.desk.request("lin", "变更", "demo")
        with self.assertRaises(Problem):
            self.desk.decide("lin", req["id"], True)
        self.assertIsNone(self.desk.decide("mei", req["id"], False)["ticket_id"])
        with self.assertRaises(Problem):
            self.desk.decide("mei", req["id"], True)
        mine = self.desk.request("mei", "自审", "demo")
        with self.assertRaises(Problem):
            self.desk.decide("mei", mine["id"], True)

    def test_concurrent_approval_creates_one_ticket(self):
        rid = self.desk.request("lin", "示例", "one")["id"]
        with ThreadPoolExecutor(max_workers=4) as pool:
            jobs = [pool.submit(self.desk.decide, "mei", rid, True) for _ in range(4)]
            self.assertEqual([j.result()["ticket_id"] for j in jobs], [1]*4)
        self.assertEqual(self.desk.metrics("mei")["approved"], 1)
        # 在隔离测试库制造写入失败，确认不会遗留“审批成功但没有工单”的状态。
        rid = self.desk.request("lin", "另一项申请", "two")["id"]
        with self.desk.transaction(write=True) as db:
            db.execute("""CREATE TRIGGER stop_ticket BEFORE INSERT ON tickets
                          BEGIN SELECT RAISE(ABORT, '模拟失败'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            self.desk.decide("mei", rid, True)
        self.assertEqual(self.desk.requests("lin")[0]["status"], "pending")
        self.assertEqual(self.desk.metrics("mei")["approved"], 1)

    def test_boundaries_and_audit(self):
        self.assertEqual(list(map(len, split_text("工"*241))), [240, 1])
        for bad in ["  ", "a"*20001, "a\x00b", "a。"*501]:
            with self.assertRaises(Problem):
                self.desk.upload("mei", "标题", bad)
        self.desk.ask("lin", "工号12345")
        with self.desk.transaction() as db:
            values = tuple(db.execute("SELECT * FROM events").fetchone())
            self.assertNotIn("12345", str(values))
            self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())
