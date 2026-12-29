"""Run against a disposable loopback stack. Creates synthetic users in an isolated department."""

import json
import math
import os
import secrets
import time
from concurrent.futures import ThreadPoolExecutor

import httpx

from .evaluate import ask, base_url, call, login, publish


def run():
    prefix = "lab_" + secrets.token_hex(5)
    passed = []

    def ok(condition, title):
        if not condition:
            raise AssertionError(title)
        passed.append(title)

    with httpx.Client(base_url=base_url(), timeout=240, trust_env=False) as c:
        ok(call(c, "GET", "/ready").json()["status"] == "ok", "ready")
        ok(c.get("/me").status_code == 401, "no anonymous access")
        admin = login(c, "admin", os.environ["ADMIN_PASSWORD"])
        ids = []
        try:

            def new(suffix, role):
                name = prefix + suffix
                password = secrets.token_urlsafe(24)
                row = call(
                    c,
                    "POST",
                    "/users",
                    admin,
                    json=dict(username=name, password=password, department_id=prefix, role=role),
                ).json()
                ids.append(row["id"])
                return login(c, name, password)

            reviewer = new("review", "reviewer")
            member = new("member", "member")
            auth = lambda t: {"Authorization": "Bearer " + t}
            ok(c.get("/users", headers=auth(member)).status_code == 403, "member cannot manage accounts")
            ok(
                c.post(
                    "/documents", data={"title": "x"}, files={"file": ("x.txt", b"a")}, headers=auth(member)
                ).status_code
                == 403,
                "member cannot publish",
            )
            ok(
                c.post(
                    "/documents",
                    data={"title": "x"},
                    files={"file": ("x.exe", b"a")},
                    headers=auth(reviewer),
                ).status_code
                == 415,
                "reject unsupported type",
            )
            did = publish(c, reviewer, "差旅报销办法", "差旅报销需要发票、行程单和审批单。")
            result = ask(c, member, "差旅报销需要哪些材料？")
            ok(
                result["sources"] and result["sources"][0]["document_id"] == did,
                "evidence points to indexed document",
            )
            path = "/sessions/" + str(result["session_id"])
            ok(c.get(path, headers=auth(reviewer)).status_code == 404, "private history")
            ok(
                c.delete("/documents/" + str(did), headers=auth(admin)).status_code == 404,
                "department isolation",
            )
            call(c, "POST", "/feedback", member, json={"turn_id": result["turn_id"], "helpful": True})
            ok(call(c, "GET", "/stats", reviewer).json()["positive"] == 1, "feedback recorded")
            call(c, "DELETE", "/documents/" + str(did), reviewer)
            hidden = call(c, "GET", path, member).json()[0]
            ok(not hidden["sources"] and hidden["mode"] == "expired", "history citation revoked")
            same = {"summary": "确认发票", "key": prefix}

            def submit(_):
                return call(c, "POST", "/requests", member, json=same).json()["id"]

            with ThreadPoolExecutor(4) as e:
                rids = list(e.map(submit, range(4)))
            ok(len(set(rids)) == 1, "concurrent idempotent requests")
            ok(
                c.post("/requests", json=dict(same, summary="不同申请"), headers=auth(member)).status_code
                == 409,
                "conflicting key",
            )
            url = f"/requests/{rids[0]}/approve"
            ok(c.post(url, headers=auth(member)).status_code == 403, "member cannot approve")
            ok(c.post(url, headers=auth(admin)).status_code == 404, "cross department review refused")

            def approve(_):
                return call(c, "POST", url, reviewer).json()["status"]

            with ThreadPoolExecutor(4) as e:
                states = list(e.map(approve, range(4)))
            ok(set(states) == {"approved"}, "concurrent approvals")
            ok(
                c.post(url.replace("approve", "reject"), headers=auth(reviewer)).status_code == 409,
                "decision is final",
            )
            state = call(c, "GET", "/requests", member).json()
            ok(
                len(state) == 1 and state[0]["delivery"] in ("disabled", "ready", "leased", "delivered"),
                "one tracked approval",
            )

            def read(_):
                start = time.perf_counter()
                call(c, "GET", "/stats", member)
                return (time.perf_counter() - start) * 1000

            start = time.perf_counter()
            with ThreadPoolExecutor(4) as e:
                times = sorted(e.map(read, range(32)))
            speed = 32 / (time.perf_counter() - start)
            call(c, "PATCH", f"/users/{ids[-1]}", admin, json={"active": False})
            ok(c.get("/me", headers=auth(member)).status_code == 401, "account deactivation")
            call(c, "POST", "/auth/logout", reviewer)
            ok(c.get("/me", headers=auth(reviewer)).status_code == 401, "logout")
            return {
                "checks": passed,
                "mode": result["mode"],
                "answer": result["answer"],
                "performance": {
                    "route": "GET /api/stats",
                    "clients": 4,
                    "requests": 32,
                    "p95_ms": round(times[math.ceil(0.95 * len(times)) - 1], 2),
                    "rps": round(speed, 2),
                },
            }
        finally:
            for i in ids:
                call(c, "PATCH", "/users/" + str(i), admin, json={"active": False})
            call(c, "POST", "/auth/logout", admin)


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
