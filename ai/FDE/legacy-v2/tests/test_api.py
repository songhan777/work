"""可选 ASGI 集成测试。显式进入应用生命周期，使用内存传输而非网络。"""

import importlib.util
import os
import secrets
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

HAS_HTTP = all(importlib.util.find_spec(k) for k in ("jwt", "httpx", "fastapi"))


@unittest.skipUnless(HAS_HTTP, "安装 requirements.txt 后启用 HTTP 集成测试")
class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        import httpx
        from app.api import app
        from app.issue import issue

        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.enterContext(patch.dict(os.environ, JWT_SECRET=secrets.token_hex(32),
                                     FDE_CHAT_MODEL="", FDE_EMBED_MODEL="",
                                     DB_PATH=str(Path(tmp.name) / "test.db")))
        await self.enterAsyncContext(app.router.lifespan_context(app))
        self.client = await self.enterAsyncContext(httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"))
        self.lin = {"Authorization": "Bearer " + issue("lin")}
        self.mei = {"Authorization": "Bearer " + issue("mei")}

    async def test_auth_and_input_validation(self):
        from app.issue import issue
        send = self.client.post
        data = {"question": "差旅报销"}
        for headers in ({}, {"Authorization": "Bearer invalid"}):
            self.assertEqual((await send("/ask", json=data, headers=headers)).status_code, 401)
        with patch("app.issue.time.time", return_value=1):
            expired = issue("lin")
        self.assertEqual((await send("/ask", json=data, headers={
            "Authorization": "Bearer " + expired})).status_code, 401)
        invalid = await send("/ask", json=dict(data, dept="sales"), headers=self.lin)
        self.assertEqual(invalid.status_code, 422)
        self.assertNotIn("sales", invalid.text)
        self.assertEqual((await self.client.get("/metrics", headers=self.lin)).status_code, 403)

    async def test_preview_contract(self):
        from app.issue import issue
        body = {"question": "差旅报销需要哪些材料？"}
        send = self.client.post
        self.assertEqual((await send("/assist", json=body)).status_code, 401)
        self.assertEqual((await send("/assist", json=dict(body, dept="finance"),
                                     headers=self.lin)).status_code, 422)
        response = await send("/assist", json=body, headers=self.lin)
        result = response.json()
        self.assertEqual(result["mode"], "offline")
        self.assertEqual(result["answer"], result["sources"][0]["quote"])
        self.assertIsNone(result["draft"])
        self.assertIn("x-trace-id", response.headers)
        bo = {"Authorization": "Bearer " + issue("bo")}
        hidden = await send("/assist", json=body, headers=bo)
        self.assertEqual(hidden.json()["sources"], [])
        self.assertNotIn("发票", hidden.text)

    async def test_full_workflow(self):
        home = await self.client.get("/")
        self.assertEqual(home.status_code, 200)
        self.assertIn("知识与工单", home.text)
        self.assertIn("frame-ancestors 'none'", home.headers["content-security-policy"])
        self.assertEqual((await self.client.get("/health")).json()["status"], "ok")
        self.assertEqual((await self.client.get("/me")).status_code, 401)
        profile = (await self.client.get("/me", headers=self.lin)).json()
        self.assertEqual(profile, {"id": "lin", "tenant": "beichen", "dept": "finance", "role": "employee"})
        send = self.client.post
        doc = {"title": "采购办法", "text": "采购流程需要预算。"}
        self.assertEqual((await send("/documents", json=doc, headers=self.lin)).status_code, 403)
        self.assertEqual((await send("/documents", json=doc, headers=self.mei)).json()["version"], 1)
        ans = await send("/ask", json={"question": "采购流程"}, headers=self.lin)
        self.assertEqual(ans.json()["answer"], doc["text"])
        self.assertIn("x-trace-id", ans.headers)
        feedback = {"turn_id": ans.json()["turn_id"], "helpful": True}
        self.assertTrue((await send("/feedback", json=feedback, headers=self.lin)).json()["helpful"])
        draft = await send("/requests", json={"summary": "咨询", "key": "a"}, headers=self.lin)
        rid = draft.json()["id"]
        self.assertEqual((await self.client.get("/requests", headers=self.mei)).json()[0]["id"], rid)
        path = f"/requests/{rid}"
        approved = await send(path + "/approve", headers=self.mei)
        self.assertEqual(approved.json()["status"], "approved")
        self.assertEqual((await send(path + "/reject", headers=self.mei)).status_code, 409)
        report = await self.client.get("/metrics", headers=self.mei)
        self.assertEqual(report.json()["approved"], 1)
