"""离线检索、模拟 Ollama HTTP 以及数据范围复核。全部使用临时库和合成文本。"""

import json
import os
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

from app.core import ABSTAIN, Desk, Problem, publish
from app.local_model import Ollama, configured
from app.retrieval import ModelUnavailable, fuse, preview
from evaluate_v2 import DATASET, run, score


class EnhancedTests(unittest.TestCase):
    def setUp(self):
        d = TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.desk = Desk(Path(d.name) / "test.db")
        self.desk.setup()

    def test_rrf_and_metrics(self):
        self.assertEqual(fuse([0, 1], [1, 2]), [1, 0, 2])
        self.assertEqual(fuse([1, 1, 2], [2]), [2, 1])
        self.assertEqual(score(["a", "b"], ["x", "a", "a", "c", "d", "b"]), (0.5, 0.5))
        with self.assertRaises(ValueError):
            score([], [])
        report = run(json.loads(DATASET.read_text(encoding="utf-8")))
        self.assertTrue(report["passed"])
        self.assertEqual((report["cases"], report["negative"], report["acl_negative"]), (22, 8, 4))
        self.assertEqual(report["macro_recall_at_5"], 1.0)
        model = Mock()
        model.semantic.side_effect = ModelUnavailable
        unverified = run(json.loads(DATASET.read_text(encoding="utf-8")), model)
        self.assertFalse(unverified["passed"])
        self.assertEqual(unverified["modes"], {"embedding_fallback": 22})

    def test_offline_and_audit(self):
        with patch.dict(os.environ, {"FDE_CHAT_MODEL": "", "FDE_EMBED_MODEL": ""}):
            self.assertIsNone(configured())
            os.environ["FDE_CHAT_MODEL"] = "demo"
            with self.assertRaises(RuntimeError):
                configured()
        result = preview(self.desk, "lin", "差旅报销材料")
        self.assertEqual(result["mode"], "offline")
        self.assertIn("发票", result["answer"])
        self.assertIsNone(result["draft"])
        self.assertEqual(self.desk.metrics("mei")["preview_offline"], 1)
        self.assertEqual(preview(self.desk, "bo", "差旅报销材料")["answer"], ABSTAIN)
        with self.desk.transaction() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM turns").fetchone()[0], 0)
            self.assertNotIn("发票", str(tuple(db.execute("SELECT * FROM events").fetchone())))

    def test_scope_and_version_before_model(self):
        with self.desk.transaction(write=True) as db:
            publish(db, "other", "finance", "隔离", "绝密字串")
        self.desk.upload("mei", "差旅报销办法", "现行条款。")
        model = Mock()
        model.semantic.return_value = []
        report = preview(self.desk, "lin", "差旅报销材料", model)
        model.semantic.assert_called_once_with("差旅报销材料", ["现行条款。"])
        model.generate.assert_not_called()
        self.assertEqual(report["sources"], [])
        with self.assertRaises(Problem):
            preview(self.desk, "unknown", "提问", model)
        self.assertEqual(model.semantic.call_count, 1)

    def test_revocation_before_generation(self):
        def transfer(*args):
            with self.desk.transaction(write=True) as db:
                db.execute("UPDATE users SET dept='sales' WHERE id='lin'")
            return [0]
        model = Mock()
        model.semantic.side_effect = transfer
        with self.assertRaises(Problem) as caught:
            preview(self.desk, "lin", "差旅报销材料", model)
        self.assertEqual(caught.exception.status, 409)
        model.generate.assert_not_called()

    def test_new_version_during_generation(self):
        def replace(*args):
            self.desk.upload("mei", "差旅报销办法", "新制度。")
            return "旧资料"
        model = Mock()
        model.semantic.return_value = [0]
        model.generate.side_effect = replace
        with self.assertRaises(Problem) as caught:
            preview(self.desk, "lin", "差旅报销材料", model)
        self.assertEqual(caught.exception.status, 409)

    def test_capacity_limit_and_fallback(self):
        model = Mock()
        self.desk.upload("mei", "其他文档", "举例。" * 31)
        self.assertEqual(preview(self.desk, "lin", "差旅报销材料", model)["mode"], "capacity_fallback")
        model.semantic.assert_not_called()
        self.desk.upload("mei", "其他文档", "举例。" * 499)
        with self.assertRaises(Problem) as caught:
            preview(self.desk, "lin", "差旅报销材料", model)
        self.assertEqual(caught.exception.status, 409)

    def test_simulated_ollama_loopback(self):
        # 只在 127.0.0.1 的系统空闲端口模拟三个 HTTP 路径，不使用机器上的模型服务。
        calls = []
        replies = {
            "/api/show": {"details": {"family": "test"}},
            "/api/embed": {"embeddings": [[1, 0], [1, 0], [0, 1]]},
            "/api/generate": {"response": "模拟草稿", "done": True, "done_reason": "stop"},
        }

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                calls.append((self.path, payload))
                self.send_response(200)
                self.end_headers()
                self.wfile.write(json.dumps(replies[self.path]).encode())

        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(thread.join, 2)
        self.addCleanup(server.shutdown)
        model = Ollama("enc", "writer", server.server_port)
        result = preview(self.desk, "lin", "旅费凭据", model)
        self.assertEqual(result["mode"], "local")
        self.assertEqual(result["draft"], "模拟草稿")
        self.assertIn("发票", result["answer"])
        self.assertEqual([c[0] for c in calls], ["/api/show", "/api/embed", "/api/show", "/api/generate"])
        self.assertFalse(calls[1][1]["truncate"])
        self.assertNotIn("客户拜访", str(calls))
        self.assertFalse(calls[-1][1]["stream"])
        replies["/api/generate"]["done_reason"] = "length"
        result = preview(self.desk, "lin", "差旅报销材料", model)
        self.assertEqual(result["mode"], "generation_fallback")
        self.assertIsNone(result["draft"])
        for vectors in ([[1], [1, 2], [1]], [[0], [0], [0]], [[float("nan")], [1], [1]], []):
            replies["/api/embed"]["embeddings"] = vectors
            result = preview(self.desk, "lin", "差旅报销材料", model)
            self.assertEqual(result["mode"], "embedding_fallback")
            self.assertIn("发票", result["answer"])
        calls.clear()
        replies["/api/show"]["remote_host"] = "blocked"
        self.assertEqual(preview(self.desk, "lin", "差旅报销材料", model)["mode"], "embedding_fallback")
        self.assertEqual(len(calls), 1)
        self.assertNotIn("差旅", str(calls))
