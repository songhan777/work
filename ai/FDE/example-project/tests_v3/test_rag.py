"""合成数据与进程内 HTTP 替身。模型协议单测不调用外部服务。"""

import io
import json
import os
import unittest
import zipfile
from unittest.mock import Mock, patch

import httpx
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
from redis.exceptions import ConnectionError as RedisConnectionError

from backend import extract, models, rag, vector_index

FINANCE = "差旅报销需要发票、行程单和审批单。请在返程后十个工作日内提交。"
SOURCES = [{"quote": FINANCE}]
QUESTION = "差旅报销需要哪些材料？"


def office(xml):
    body = io.BytesIO()
    with zipfile.ZipFile(body, "w") as archive:
        archive.writestr("[Content_Types].xml", "<Types/>")
        archive.writestr("word/document.xml", xml)
    return body.getvalue()


def pdf_bytes():
    writer = PdfWriter()
    page = writer.add_blank_page(width=200, height=200)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
    )
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 20 110 Td (Invoice) Tj ET")
    page[NameObject("/Contents")] = stream
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


class ExtractTests(unittest.TestCase):
    def test_uploaded_documents(self):
        self.assertEqual(extract.extract("差旅.MD", FINANCE.encode("utf-8-sig")), FINANCE)
        self.assertEqual(extract.extract("policy.txt", b"ok\r\nnext"), "ok\nnext")
        xml = (
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            "<w:body><w:p><w:r><w:t>发票</w:t></w:r></w:p></w:body></w:document>"
        )
        self.assertEqual(extract.extract("政策.docx", office(xml)), "发票")
        self.assertEqual(extract.extract("invoice.pdf", pdf_bytes()), "Invoice")

    def test_rejected_uploads(self):
        evil = office('<!DOCTYPE x [<!ENTITY a "string">]><x>&a;</x>')
        for filename, payload in [
            ("../notes.md", b"text"),
            ("empty.md", b" "),
            ("fake.pdf", b"not a pdf"),
            ("bad.docx", evil),
            ("a.pdf", b"%PDF-invalid"),
            ("malformed.txt", b"\xff"),
            ("config.txt", b"a\x00b"),
            ("word.docm", b"PK\x03\x04xxx"),
            ("limit.txt", b"x" * (extract.MAX_BYTES + 1)),
        ]:
            with self.subTest(filename=filename), self.assertRaises(extract.ExtractionError):
                extract.extract(filename, payload)

    def test_bounded_chunks(self):
        text = ("人工确认发票编号，无有效凭据请退回。" * 60).strip()
        chunks = rag.split_text(text)
        self.assertTrue(all(0 < len(t) <= rag.CHUNK_LEN for t in chunks))
        self.assertEqual(chunks[0] + "".join(t[rag.OVERLAP :] for t in chunks[1:]), text)
        with self.assertRaises(extract.ExtractionError):
            rag.split_text("记录" * 100_000)


class ModelTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(
            os.environ,
            {
                "MODEL_PROVIDER": "openai",
                "MODEL_BASE_URL": "https://model.invalid/v1",
                "MODEL_API_KEY": "chat-only",
                "CHAT_MODEL": "chat-1",
                "EMBED_MODEL": "text-embedding-3-small",
                "EMBED_DIM": "2",
            },
            clear=True,
        )
        env.start()
        self.addCleanup(env.stop)
        models._BREAKERS.clear()
        self.addCleanup(models._BREAKERS.clear)
        self.calls = []
        self.replies = []

        def handle(request):
            self.calls.append((str(request.url), request.headers, json.loads(request.content)))
            return self.replies.pop(0)

        real = httpx.Client
        client = patch.object(
            models.httpx,
            "Client",
            side_effect=lambda **kw: real(transport=httpx.MockTransport(handle), **kw),
        )
        client.start()
        self.addCleanup(client.stop)

    @staticmethod
    def openai_stream(reason="stop", complete=True):
        content = [
            {"choices": [{"delta": {"content": "发"}}]},
            {"choices": [{"delta": {"content": "票[1]"}}]},
            {"choices": [{"delta": {}, "finish_reason": reason}]},
            {"choices": [], "usage": {"prompt_tokens": 11, "completion_tokens": 3}},
        ]
        data = "".join("data: " + json.dumps(event) + "\n\n" for event in content)
        return httpx.Response(200, text=data + ("data: [DONE]\n\n" if complete else ""))

    def test_refusal_and_extract_only(self):
        self.assertEqual(list(models.generate(QUESTION, [], []))[-1]["mode"], "abstain")
        os.environ["MODEL_PROVIDER"] = "extractive"
        output = list(models.generate(QUESTION, SOURCES, []))
        self.assertIn(FINANCE, output[0]["delta"])
        self.assertEqual(output[-1]["mode"], "extractive")
        self.assertIsNone(rag.prepare(FINANCE, "t", "d", None)[0]["embedding"])
        self.assertTrue(models.probe()["ok"])
        self.assertFalse(self.calls)

    def test_split_endpoints_and_reordered_embeddings(self):
        os.environ["EMBED_BASE_URL"] = "http://127.0.0.1:58124/v1"
        self.replies.append(
            httpx.Response(
                200, json={"data": [{"index": 1, "embedding": [2, 3]}, {"index": 0, "embedding": [1, 2]}]}
            )
        )
        result = models.embed(models.settings(), ["a", "b", "b"], "t", "d", None)
        self.assertEqual(result, [[1, 2], [2, 3], [2, 3]])
        self.assertEqual(self.calls[0][0], "http://127.0.0.1:58124/v1/embeddings")
        self.assertNotIn("authorization", self.calls[0][1])
        self.assertEqual(self.calls[0][2]["dimensions"], 2)

    def test_bad_vectors_and_missing_rows(self):
        for value in ([0, 0], [float("nan"), 1], [True, 1], [1], None):
            with self.assertRaises(models.ModelError):
                models.vector(value, 2)
        self.replies.append(httpx.Response(200, json={"data": []}))
        with self.assertRaises(models.ModelError):
            models.embed(models.settings(), ["x"], "t", "d", None)

    def test_credential_and_endpoint_rules(self):
        self.assertNotIn("chat-only", repr(models.settings()))
        for address in (
            "http://example.com/v1",
            "https://user:secret@example.com/v1",
            "https://host/v1?key=q",
        ):
            with self.subTest(address=address), patch.dict(os.environ, MODEL_BASE_URL=address):
                with self.assertRaises(models.ModelError):
                    models.settings()

    def test_key_scope_cache_validation_and_outage(self):
        cache = Mock()
        cache.mget.side_effect = [
            ["[1,0]"],
            ["[1,0]"],
            ["[1,0]"],
            ["[1,0]"],
            RedisConnectionError(),
            ["[0,0]"],
        ]
        cache.pipeline.side_effect = RedisConnectionError()
        for tenant, dept in (("a", "b"), ("a", "c"), ("b", "c")):
            self.assertEqual(models.embed(models.settings(), [FINANCE], tenant, dept, cache), [[1, 0]])
        os.environ["EMBED_MODEL"] = "other"
        models.embed(models.settings(), [FINANCE], "a", "b", cache)
        keys = {call.args[0][0] for call in cache.mget.call_args_list}
        self.assertEqual(len(keys), 4)
        self.assertTrue(all(FINANCE not in k for k in keys))
        self.assertFalse(self.calls)
        for _ in range(2):
            self.replies.append(httpx.Response(200, json={"data": [{"index": 0, "embedding": [1, 2]}]}))
            self.assertEqual(models.embed(models.settings(), [FINANCE], "a", "b", cache), [[1, 2]])

    def test_openai_stream_no_previous_answer(self):
        self.replies.append(self.openai_stream())
        history = [{"question": "上一问题", "answer": "不可见的旧答案"}]
        events = list(models.generate(QUESTION, SOURCES, history))
        self.assertEqual("".join(e.get("delta", "") for e in events), "发票[1]")
        self.assertEqual(
            events[-1], {"input_tokens": 11, "output_tokens": 3, "model": "chat-1", "mode": "openai"}
        )
        request = self.calls[0][2]
        self.assertNotIn("旧答案", request["messages"][1]["content"])
        self.assertNotIn("tools", request)

    def test_source_review_on_fragment_or_missing_reference(self):
        for draft in ("1", "[1]", "10[1]", "返程后提交"):
            body = self.openai_stream().text.replace(json.dumps("发"), json.dumps(""))
            body = body.replace(json.dumps("票[1]"), json.dumps(draft))
            self.replies.append(httpx.Response(200, text=body))
            usage = list(models.generate(QUESTION, SOURCES, []))[-1]
            self.assertEqual(usage["mode"], "source_review")
            self.assertEqual(usage["output_tokens"], 3)

    def test_citation_validation_before_completion(self):
        self.assertIn("未给出", models._citation_notice("无法确认。", 1))
        self.assertIn("部分", models._citation_notice("发票 [1]", 2))
        self.assertEqual(models._citation_notice("发票 [1、2]", 2), "")
        for text in ("[0]", "[1,3]", "［９］", "[99999999999]"):
            with self.assertRaises(models.ModelError):
                models._citation_notice(text, 2)
        self.replies.append(httpx.Response(200, text=self.openai_stream().text.replace("[1]", "[4]")))
        with self.assertRaisesRegex(models.ModelError, "来源编号"):
            list(models.generate(QUESTION, SOURCES, []))

    def test_no_silent_replay_of_partial_stream(self):
        for response in (self.openai_stream(complete=False), self.openai_stream(reason="length")):
            self.replies.append(response)
            events = models.generate(QUESTION, SOURCES, [])
            self.assertEqual(next(events)["delta"], "发")
            with self.assertRaises(models.ModelError):
                list(events)
        self.assertEqual(len(self.calls), 2)

    def test_local_model_check_and_stream(self):
        os.environ.update(MODEL_PROVIDER="ollama", MODEL_BASE_URL="http://ollama:11434")
        self.replies.extend(
            [
                httpx.Response(200, json={"details": {"format": "gguf"}}),
                httpx.Response(200, json={"embeddings": [[1, 2]]}),
                httpx.Response(200, json={"details": {"format": "gguf"}}),
                httpx.Response(
                    200,
                    text='{"message":{"content":"发票[1]"}}\n'
                    '{"done":true,"done_reason":"stop","eval_count":3,"prompt_eval_count":2}\n',
                ),
            ]
        )
        self.assertTrue(models.probe()["ok"])
        self.assertEqual(
            [url.rsplit("/", 1)[-1] for url, _, _ in self.calls], ["show", "embed", "show", "chat"]
        )
        self.assertFalse(self.calls[1][2]["truncate"])
        self.replies.append(
            httpx.Response(200, json={"remote_host": "outside", "details": {"format": "gguf"}})
        )
        self.assertFalse(models.probe()["ok"])
        self.assertEqual(len(self.calls), 5)

    def test_reranker_is_separate(self):
        os.environ.update(
            RERANK_MODEL="rerank",
            RERANK_URL="https://rerank.invalid/v2/rerank",
            RERANK_API_KEY="independent",
        )
        self.replies.append(
            httpx.Response(
                200,
                json={
                    "results": [{"index": 1, "relevance_score": 0.9}, {"index": 0, "relevance_score": 0.1}]
                },
            )
        )
        result = models.rerank(models.settings(), QUESTION, [{"quote": "a"}, {"quote": "b"}])
        self.assertEqual(result[0]["quote"], "b")
        self.assertEqual(self.calls[0][1]["authorization"], "Bearer independent")

    def test_retry_and_breaker(self):
        self.replies.extend([httpx.Response(503), self.openai_stream()])
        with patch.object(models.time, "sleep"):
            self.assertEqual(list(models.generate(QUESTION, SOURCES, []))[-1]["mode"], "openai")
        for _ in range(3):
            self.replies.append(httpx.Response(401, text="secret"))
            with self.assertRaisesRegex(models.ModelError, "HTTP 401"):
                list(models.generate(QUESTION, SOURCES, []))
        with self.assertRaisesRegex(models.ModelError, "熔断"):
            list(models.generate(QUESTION, SOURCES, []))
        self.assertEqual(len(self.calls), 5)


class RetrievalTests(unittest.TestCase):
    def test_query_rewrite_and_fusion(self):
        history = [{"question": QUESTION, "answer": "不要复用的旧正文"}]
        self.assertTrue(rag.rewrite("那返程后呢？", history).startswith(QUESTION))
        self.assertEqual(rag.rewrite("会议时间", history), "会议时间")
        rows = [
            dict(chunk_id=n, document_id=n, ordinal=1, version=1, title=str(n), quote=FINANCE)
            for n in [1, 2, 3]
        ]
        result = rag.fuse(rows[:2], rows[1:])
        self.assertEqual([r["chunk_id"] for r in result], [2, 1, 3])
        self.assertEqual(result[0]["score"], round(1 / 61 + 1 / 62, 8))

    def test_scope_and_wrong_dimension_guard(self):
        conn = Mock()
        conn.execute.return_value.fetchall.return_value = []
        with patch.dict(os.environ, MODEL_PROVIDER="extractive"):
            self.assertEqual(rag.search(conn, "beichen", "sales", QUESTION, None), [])
        with patch.dict(os.environ, VECTOR_INDEX="exact"):
            rag._semantic(conn, "beichen", "sales", [1, 2], models.Config("ollama", dim=2))
        for call in conn.execute.call_args_list:
            sql, params = call.args
            self.assertIn("d.status='ready'", sql)
            self.assertIn("c.tenant_id=%s AND c.department_id=%s", sql)
            self.assertIn("beichen", params)
            self.assertIn("sales", params)
        self.assertIn("CASE WHEN vector_dims", conn.execute.call_args.args[0])

    def test_index_dimensions_and_plan(self):
        for bad in (True, 0, 2001, 3.0, "2;SELECT 1", "-4", "０２", None):
            with self.assertRaises(ValueError):
                vector_index.index_sql(bad)
        for dim in (1, 512, 2000):
            self.assertIn(f"vector({dim})", vector_index.index_sql(dim))
        conn = Mock()
        conn.execute.return_value.fetchall.return_value = []
        cfg = models.Config("openai", dim=2)
        with patch.dict(os.environ, VECTOR_INDEX="hnsw"):
            rag._semantic(conn, "test", "a", [1, 0], cfg)
            self.assertIn("extversion", conn.execute.call_args_list[0].args[0])
            sql, args = conn.execute.call_args.args
            self.assertIn(vector_index.expression(2, query=True), sql)
            self.assertIn("vector_dims(c.embedding)=2 AND c.embedding_model=%s", sql)
            self.assertIn("d.status='ready'", sql)
            self.assertEqual(args[1:4], ("test", "a", cfg.namespace))
            self.assertNotIn("CREATE INDEX", sql)
        with patch.dict(os.environ, VECTOR_INDEX="other"), self.assertRaises(ValueError):
            rag._semantic(conn, "test", "a", [1, 0], cfg)


if __name__ == "__main__":
    unittest.main()
