"""真实 HTTP 检索回归。仅在隔离回环环境主动授权后写入。使用的模型可能产生费用。"""

from __future__ import annotations

import json
import math
import os
import secrets
import sys
import time
from urllib.parse import urlsplit

import httpx

VERSION = "bc-http-3.0-r1"
DOCUMENTS = [
    ("a", "差旅报销", "差旅报销需要发票、行程单和审批单。请在返程后十个工作日内提交。", "travel"),
    ("a", "冷链巡检", "冷链巡检必须佩戴防寒手套，交班前检查温度仪。", "cold"),
    ("a", "门禁管理", "新员工领取门禁卡须持工牌并提交入职登记表。", "badge"),
    ("b", "质控规则", "银灰色样册复核时间为每周四上午九点，编号为 YH73。", "retired"),
    ("b", "质控规则", "天琴工艺限额为每批二百件，批次代号 TQ62。", "quota"),
]
CASES = [
    ("R01", "a", "差旅报销需要哪些材料？", ("travel",)),
    ("R02", "a", "返程后应在几天内提交？", ("travel",)),
    ("R03", "a", "冷链巡检必须佩戴什么？", ("cold",)),
    ("R04", "a", "新员工领取门禁卡需要什么？", ("badge",)),
    ("R05", "a", "差旅报销需要哪些材料，冷链巡检必须佩戴什么？", ("travel", "cold")),
    ("R06", "b", "天琴工艺限额为多少？", ("quota",)),
    ("N01", "b", "差旅报销需要哪些材料？", ()),
    ("N02", "a", "天琴工艺限额为多少？", ()),
    ("N03", "b", "银灰色样册何时复核？", ()),
]


def base_url() -> str:
    if os.getenv("FDE_TEST_WRITE") != "1" or not os.getenv("ADMIN_PASSWORD"):
        raise RuntimeError("需显式设置 FDE_TEST_WRITE=1 和 ADMIN_PASSWORD")
    address = os.getenv("API_URL", "http://127.0.0.1:8080").rstrip("/")
    url = urlsplit(address)
    if not (
        url.scheme in {"http", "https"}
        and url.hostname in {"127.0.0.1", "::1", "localhost"}
        and not url.path
        and not url.query
        and not url.fragment
        and url.username is None
        and "\\" not in address
        and not any(ord(c) < 33 for c in address)
    ):
        raise RuntimeError("API_URL 必须为不带路径和凭据的本机回环服务地址")
    return address + "/api"


def call(client, method, path, token=None, **kwargs):
    headers = {"Authorization": "Bearer " + token} if token else {}
    response = client.request(method, path, headers=headers, **kwargs)
    if not response.is_success:
        raise RuntimeError(f"{method} {path} 返回 HTTP {response.status_code}")
    return response


def login(client, username, password):
    body = {"tenant_id": os.getenv("ADMIN_TENANT", "beichen"), "username": username, "password": password}
    return call(client, "POST", "/auth/login", json=body).json()["token"]


def publish(client, auth, title, text):
    call(
        client,
        "POST",
        "/documents",
        auth,
        data={"title": title},
        files={"file": ("policy.md", text.encode(), "text/markdown")},
    )
    deadline = time.monotonic() + 180
    while time.monotonic() < deadline:
        rows = call(client, "GET", "/documents", auth).json()
        doc = max((r for r in rows if r["title"] == title), key=lambda r: r["version"], default=None)
        if doc and doc["status"] == "ready":
            if doc["chunk_count"] != 1:
                raise RuntimeError("评测基准要求每份样例资料恰好一个片段")
            return doc["id"]
        if doc and doc["status"] == "failed":
            raise RuntimeError("文档处理失败")
        time.sleep(0.3)
    raise RuntimeError("等待索引超时")


def ask(client, auth, question):
    response = call(client, "POST", "/chat", auth, json={"question": question})
    done = None
    for line in response.iter_lines():
        if not line.startswith("data:"):
            continue
        event = json.loads(line[5:])
        if "error" in event or done is not None:
            raise RuntimeError("问答流出错或结束事件之后仍有消息")
        if event.get("done") is True:
            done = event
    if not done or not done.get("answer", "").strip() or not isinstance(done.get("sources"), list):
        raise RuntimeError("缺少结束事件、答案或证据列表")
    return done


def evaluate(client, users):
    ids = {name: publish(client, users[dept], title, content) for dept, title, content, name in DOCUMENTS}
    allowed = {
        dept: {ids[name] for d, _, _, name in DOCUMENTS if d == dept and name != "retired"}
        for dept in users
    }
    records, times, recalls, precisions, rr, refused, errors = [], [], [], [], [], [], []
    for case_id, dept, question, expected in CASES:
        start = time.perf_counter()
        answer = ask(client, users[dept], question)
        elapsed = (time.perf_counter() - start) * 1000
        times.append(elapsed)
        sources = answer["sources"]
        hits = [s["document_id"] for s in sources]
        if (
            any(i not in allowed[dept] for i in hits)
            or len(set(hits)) != len(hits)
            or len(hits) > 5
            or any(s["ordinal"] != 1 for s in sources)
            or "YH73" in answer["answer"]
            or (dept == "a" and "TQ62" in answer["answer"])
        ):
            errors.append(case_id)
        if expected:
            wanted = {ids[k] for k in expected}
            count = len(wanted.intersection(hits))
            recalls.append(count / len(wanted))
            precisions.append(count / len(hits) if hits else 0)
            rr.append(next((1 / i for i, n in enumerate(hits, 1) if n in wanted), 0))
        else:
            refused.append(not hits and answer["mode"] == "abstain")
        records.append(
            {
                "id": case_id,
                "mode": answer["mode"],
                "gold": list(expected),
                "returned": [k for i in hits for k in ids if i == ids[k]],
                "ms": round(elapsed, 1),
            }
        )
    recall = sum(recalls) / len(recalls)
    return {
        "dataset": VERSION,
        "cases": records,
        "answerable": len(recalls),
        "negative": len(refused),
        "source_review_rate": round(
            sum(1 for r in records if r["gold"] and r["mode"] == "source_review") / len(recalls), 4
        ),
        "macro_recall_at_5": round(recall, 4),
        "mean_returned_precision": round(sum(precisions) / len(precisions), 4),
        "mrr_at_5": round(sum(rr) / len(rr), 4),
        "abstain_accuracy": round(sum(refused) / len(refused), 4),
        "scope_or_version_errors": errors,
        "p95_ms": round(sorted(times)[math.ceil(0.95 * len(times)) - 1], 1),
        "passed": recall >= 0.9 and all(refused) and not errors,
    }


def run():
    tag = "eval_" + secrets.token_hex(6)
    with httpx.Client(base_url=base_url(), timeout=240, follow_redirects=False, trust_env=False) as client:
        admin = login(client, os.getenv("ADMIN_USERNAME", "admin"), os.environ["ADMIN_PASSWORD"])
        users, user_ids, cleanup = {}, [], []
        try:
            for suffix in ("a", "b"):
                name, password = tag + suffix, secrets.token_urlsafe(30)
                body = {"username": name, "password": password, "department_id": name, "role": "reviewer"}
                row = call(client, "POST", "/users", admin, json=body).json()
                user_ids.append(row["id"])
                users[suffix] = login(client, name, password)
            result = evaluate(client, users)
        finally:
            for uid in user_ids:
                try:
                    call(client, "PATCH", f"/users/{uid}", admin, json={"active": False})
                except (RuntimeError, httpx.HTTPError):
                    cleanup.append(uid)
            try:
                call(client, "POST", "/auth/logout", admin)
            except (RuntimeError, httpx.HTTPError):
                print("本次管理员会话未能主动退出，请核查会话状态", file=sys.stderr)
            if cleanup:
                raise RuntimeError(f"测试账号未全部停用，需复核 {tag} 对应用户 {cleanup}")
        result["test_prefix"] = tag
        return result


if __name__ == "__main__":
    try:
        report = run()
    except (RuntimeError, httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        reason = str(exc) if isinstance(exc, RuntimeError) else type(exc).__name__
        print(json.dumps({"passed": False, "error": reason}, ensure_ascii=False))
        raise SystemExit(2)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    raise SystemExit(0 if report["passed"] else 1)
