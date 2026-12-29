"""比较相同冻结语料上的原有首条摘录与 V2 候选排名。默认不调用模型。"""

import argparse
import json
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory

from app.core import ABSTAIN, Desk, publish
from app.local_model import configured
from app.retrieval import preview

DATASET = Path(__file__).resolve().parent / "datasets" / "retrieval-v2.json"


def reference(source):
    return f"{source['title']}@{source['version']}#{source['chunk']}"


def score(gold, ranked):
    expected = set(gold)
    if not expected:
        raise ValueError("拒答题不能混入 Recall 分母")
    top = ranked[:5]
    recall = len(expected.intersection(top)) / len(expected)
    rr = next((1 / i for i, key in enumerate(top, 1) if key in expected), 0)
    return recall, rr


def run(dataset, model=None):
    with TemporaryDirectory() as tmp:
        desk = Desk(Path(tmp) / "eval.db")
        desk.setup()
        with desk.transaction(write=True) as db:
            # 以题库内的冻结语料取代临时库的两份种子文档。
            db.execute("DELETE FROM chunks")
            db.execute("DELETE FROM documents")
            for dept, title, body in dataset["corpus"]:
                publish(db, "beichen", dept, title, body)
            # 同时验证返回的每条来源属于当前部门最新版，包括可回答题中的干扰候选。
            allowed = {uid: {(d, c) for d, c in db.execute("""
                SELECT d.id, c.chunk FROM documents d JOIN chunks c ON d.id=c.document_id
                JOIN users u ON d.tenant=u.tenant AND d.dept=u.dept
                WHERE u.id=? AND d.version=(SELECT MAX(n.version) FROM documents n
                WHERE n.title=d.title AND n.dept=d.dept AND n.tenant=d.tenant)
                """, (uid,))} for uid, in db.execute("SELECT id FROM users")}

        details, blocked, missed, invalid = [], [], [], []
        recalls, reciprocal, baseline, at_1, precision = [], [], [], [], []
        modes = Counter()
        negatives = acl_count = 0
        for case in dataset["cases"]:
            name, uid, q = case["id"], case["uid"], case["q"]
            old = desk.ask(uid, q)
            result = preview(desk, uid, q, model)
            modes[result["mode"]] += 1
            ranked = [reference(s) for s in result["sources"]]
            if any((s["document_id"], s["chunk"]) not in allowed[uid] for s in result["sources"]):
                invalid.append(name)
            if "gold" in case:
                recall, rr = score(case["gold"], ranked)
                baseline.append(score(case["gold"], [reference(s) for s in old["sources"]])[0])
                at_1.append(score(case["gold"], ranked[:1])[0])
                correct = len(set(case["gold"]).intersection(ranked))
                precision.append(correct / len(ranked) if ranked else 0)
                recalls.append(recall)
                reciprocal.append(rr)
                if recall < 1:
                    missed.append(name)
            else:
                negatives += 1
                acl_count += int(case["reason"] == "acl")
                if ranked or result["answer"] != ABSTAIN or result["draft"]:
                    blocked.append(name)
            details.append({"id": name, "top5": ranked})
    if not (recalls and negatives and acl_count) or len({x["id"] for x in details}) != len(details):
        raise ValueError("缺少样本组或存在重复题号")
    average = sum(recalls) / len(recalls)
    # 不能用离线降级覆盖本机模型的故障。
    mode_ok = set(modes) == ({"local"} if model else {"offline"})
    return {
        "version": dataset["version"], "cases": len(details), "modes": dict(modes),
        "answerable": len(recalls), "negative": negatives, "acl_negative": acl_count,
        "baseline_macro_recall_at_1": round(sum(baseline)/len(baseline), 4),
        "macro_recall_at_1": round(sum(at_1)/len(at_1), 4),
        "macro_recall_at_5": round(average, 4),
        "mean_returned_precision": round(sum(precision)/len(precision), 4),
        "mrr_at_5": round(sum(reciprocal)/len(reciprocal), 4),
        "abstain_accuracy": round(1-len(blocked)/negatives, 4),
        "unexpected_evidence": blocked, "scope_or_version_errors": invalid, "partial_or_missed": missed,
        "passed": mode_ok and average >= 0.9 and not (blocked or invalid), "rankings": details,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local", action="store_true", help="使用已配置的本机模型，任何降级均使验收失败")
    args = parser.parse_args()
    model = configured() if args.local else None
    if args.local and model is None:
        parser.error("--local 需要配置 FDE_EMBED_MODEL 和 FDE_CHAT_MODEL")
    report = run(json.loads(DATASET.read_text(encoding="utf-8")), model)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    raise SystemExit(0 if report["passed"] else 1)
