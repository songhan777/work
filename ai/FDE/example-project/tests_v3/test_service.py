"""服务边界和失败出口。无需外部依赖进程。"""

import json
import os
import unittest
from unittest.mock import MagicMock, Mock, patch

from fastapi import HTTPException

from backend import auth, chat, db, import_v2, worker
from backend.api import app


class ServiceTests(unittest.TestCase):
    def test_no_production_placeholder(self):
        with patch.dict(os.environ, dict(APP_ENV="production", MODEL_PROVIDER="extractive"), clear=True):
            with self.assertRaises(RuntimeError):
                db.validate()

    def test_model_config_required(self):
        with patch.dict(os.environ, dict(MODEL_PROVIDER="openai"), clear=True):
            with self.assertRaises(RuntimeError):
                db.validate()

    def test_hnsw_dim_bound(self):
        with patch.dict(os.environ, dict(VECTOR_INDEX="hnsw", EMBED_DIM="3072"), clear=True):
            with self.assertRaises(RuntimeError):
                db.validate()

    def test_legacy_short_names(self):
        self.assertEqual(import_v2.username("bo"), "v2_bo")
        self.assertEqual(import_v2.username("mei"), "mei")

    def test_roles(self):
        auth.access({"role": "reviewer"})
        with self.assertRaises(HTTPException):
            auth.access({"role": "member"})
        with self.assertRaises(HTTPException):
            auth.access({"role": "reviewer"}, True)

    def test_rate_limit(self):
        cache = Mock()
        cache.eval.return_value = 13
        with self.assertRaises(HTTPException) as e:
            auth.limit(cache, "login:abc", 12)
        self.assertEqual(e.exception.status_code, 429)

    def test_session_revoked_no_stream(self):
        state = MagicMock()
        state.cache.get.return_value = None
        u = {"key": "absent", "id": 1}
        with patch("backend.chat.models.generate") as generate:
            events = list(chat.stream(state, u, None, "hello", [], []))
        self.assertIn("error", events[-1])
        generate.assert_not_called()

    def test_partial_stream_is_not_an_answer(self):
        def broken(*args):
            yield {"delta": "临时"}
            raise RuntimeError("private material")

        with patch("backend.chat.recheck"), patch("backend.chat.models.generate", broken):
            events = list(chat.stream(MagicMock(), {}, None, "q", [], []))
        self.assertEqual(json.loads(events[0][6:]), {"delta": "临时"})
        self.assertIn("error", events[-1])
        self.assertNotIn("private material", "".join(events))
        self.assertNotIn('"done"', "".join(events))

    def test_final_review_contains_only_sources_and_preserves_usage(self):
        state = MagicMock()
        state.pool.connection.return_value.__enter__.return_value.execute.return_value.fetchone.return_value = {
            "id": 2
        }
        usage = {"mode": "source_review", "model": "x", "input_tokens": 12, "output_tokens": 1}
        events = [{"delta": "77"}, usage]
        with (
            patch("backend.chat.recheck"),
            patch("backend.chat.db.audit"),
            patch("backend.chat.models.generate", return_value=events),
        ):
            stream = list(chat.stream(state, {}, 1, "多久？", [{"quote": "十个工作日"}], []))
        result = json.loads(stream[-1][6:])
        self.assertTrue(result["done"])
        self.assertNotIn("77", result["answer"])
        self.assertIn("[1] 十个工作日", result["answer"])
        self.assertEqual(result["output_tokens"], 1)

    def test_insecure_callback_is_rejected(self):
        with patch.dict(os.environ, dict(APP_ENV="production", WEBHOOK_URL="http://127.0.0.1:9911")):
            with self.assertRaises(ValueError):
                worker.send(None, {})

    def test_no_model_side_effect_endpoint(self):
        schema = app.openapi()
        self.assertNotIn("/internal/metrics", schema["paths"])
        for endpoint in (
            "/api/requests/{id}/approve",
            "/api/users",
            "/api/models/probe",
            "/api/documents",
            "/api/chat",
        ):
            self.assertTrue(schema["paths"][endpoint]["post"]["security"])
        self.assertEqual(
            set(schema["components"]["schemas"]["Question"]["properties"]), {"question", "session_id"}
        )
