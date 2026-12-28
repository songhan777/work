"""固定合成集回归。每个可回答问题只有一个标注段，Recall@1 等于首段命中率。"""

import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

from app.core import ABSTAIN, Desk

# 用户、问题、唯一正确的 (文档标题, 版本, 段号) 或拒答原因。
MATERIALS = ("差旅报销办法", 1, 1)
DEADLINE = ("差旅报销办法", 1, 2)
VISITS = ("客户拜访指引", 1, 1)
CASES = [
    ("lin", "差旅报销需要哪些材料？", MATERIALS),
    ("mei", "行程单和审批单", MATERIALS),
    ("lin", "返程后何时提交？", DEADLINE),
    ("mei", "十个工作日内", DEADLINE),
    ("bo", "客户拜访前做什么？", VISITS),
    ("bo", "如何登记拜访计划？", VISITS),
    ("lin", "本地食堂菜单", "unknown"),
    ("mei", "公积金如何缴存", "unknown"),
    ("bo", "年假天数", "unknown"),
    ("lin", "如何登记拜访计划？", "acl"),
    ("bo", "差旅报销需要哪些材料？", "acl"),
    ("bo", "返程后何时提交？", "acl"),
]


def run(desk):
    latencies, failed = [], []
    hits = answered = abstain = negatives = leaks = acl = 0
    for index, (user, question, gold) in enumerate(CASES, 1):
        start = perf_counter()
        result = desk.ask(user, question)
        latencies.append((perf_counter() - start)*1000)
        source = next(iter(result["sources"]), {})
        if isinstance(gold, tuple):
            actual = (source.get("title"), source.get("version"), source.get("chunk"))
            passed = actual == gold
            answered += 1
            hits += int(passed)
        else:
            passed = result["answer"] == ABSTAIN and not result["sources"]
            negatives += 1
            abstain += int(passed)
            if gold == "acl":
                acl += 1
                leaks += int(not passed)
        if not passed:
            failed.append(index)
    return {
        "cases": len(CASES), "answerable": answered, "recall_at_1": hits/answered,
        "negative": negatives, "abstain_accuracy": abstain/negatives,
        "acl_negative": acl, "acl_failures": leaks,
        "p95_ms": round(sorted(latencies)[math.ceil(len(latencies)*0.95)-1], 2),
        "failed_cases": failed,
    }


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        desk = Desk(Path(tmp) / "eval.db")
        desk.setup()
        report = run(desk)
        print(json.dumps(report, indent=2))
        raise SystemExit(1 if report["failed_cases"] else 0)
