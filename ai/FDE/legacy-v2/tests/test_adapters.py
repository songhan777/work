"""可选依赖测试。模拟模型与缓存，不会向外部服务发送信息。"""

import importlib.util
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

HAS_EXTRA = all(importlib.util.find_spec(name) for name in ("openai", "redis", "psycopg"))


@unittest.skipUnless(HAS_EXTRA, "安装 requirements-extra.txt 后启用适配器测试")
class AdapterTests(unittest.IsolatedAsyncioTestCase):
    async def test_scoped_cache(self):
        from app.integrations import DIM, cache_key, embed_cached, vector_json

        scope = ("beichen", "finance")
        other = ("beichen", "sales")
        self.assertNotEqual(cache_key(scope, "a", "文档"), cache_key(other, "a", "文档"))
        with self.assertRaises(ValueError):
            vector_json([0.0] * DIM)
        vector = [0.1] * DIM
        ai, cache = AsyncMock(), AsyncMock()
        cache.get.return_value = None
        ai.embeddings.create.return_value = SimpleNamespace(data=[SimpleNamespace(embedding=vector)])
        result = await embed_cached(ai, cache, scope, "a", "文档")
        cache.get.return_value = result
        self.assertEqual(await embed_cached(ai, cache, scope, "a", "文档"), result)
        ai.embeddings.create.assert_awaited_once()
        cache.set.assert_awaited_once()

    async def test_stream_termination(self):
        from app.core import ABSTAIN
        from app.integrations import stream_answer

        ai = AsyncMock()

        async def collect(sources):
            return [chunk async for chunk in stream_answer(ai, "example", "问题", sources)]

        self.assertEqual(await collect([]), [ABSTAIN])
        ai.responses.create.assert_not_awaited()
        stream = ai.responses.create.return_value
        delta = SimpleNamespace(type="response.output_text.delta", delta="片段")
        stream.__aiter__.return_value = [delta, SimpleNamespace(type="response.completed")]
        self.assertEqual(await collect([{"chunk": 1}]), ["片段"])
        stream.__aiter__.return_value = [delta]
        with self.assertRaises(RuntimeError):
            await collect([{"chunk": 1}])
