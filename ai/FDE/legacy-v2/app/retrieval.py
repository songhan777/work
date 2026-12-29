"""V2 受限检索。先在 SQLite 限定可见范围，再排序。网络等待不持有数据库事务。"""

import json
import math
from collections import Counter
from time import perf_counter

from .core import ABSTAIN, Problem, audit, clean, cosine, embed, scope

RRF_K = 60
MAX_ROWS = 500
LOCAL_LIMIT = 32


class ModelUnavailable(Exception):
    """适配器仅对可预期的模型错误降级，不吞掉数据库错误或权限变更。"""


def visible(db, user):
    # 与 /ask 一致，文档按租户、部门、标题选最新版。超过实验规模时拒绝截断。
    rows = db.execute("""
        SELECT d.id, d.title, d.version, c.chunk, c.body, c.embedding
          FROM documents d JOIN chunks c ON c.document_id=d.id
         WHERE d.tenant=? AND d.dept=?
           AND NOT EXISTS (SELECT 1 FROM documents n
                WHERE n.tenant=d.tenant AND n.dept=d.dept
                  AND n.title=d.title AND n.version>d.version)
         ORDER BY d.id DESC, c.chunk LIMIT ?""", (*scope(user), MAX_ROWS + 1)).fetchall()
    if len(rows) > MAX_ROWS:
        raise Problem(409, "增强预览最多处理 500 个当前片段，请使用分区索引")
    return rows


def check_snapshot(db, user, original, rows):
    if scope(user) != original or visible(db, user) != rows:
        raise Problem(409, "授权或资料已变化，请重新发起预览")


def sparse_rankings(question, rows):
    """字符二元组计数余弦 + BM25。BM25 额外索引标题，IDF 只统计授权片段。"""
    query = embed(question)
    if not query or not rows:
        return [], []
    bodies = [Counter(json.loads(row["embedding"])) for row in rows]
    fields = [body + embed(row["title"]) for body, row in zip(bodies, rows)]
    lengths = [sum(counts.values()) for counts in fields]
    avg = sum(lengths) / len(rows) or 1.0
    freq = Counter(term for field in fields for term in field)
    k1, b = 1.2, 0.75
    bm, cos = {}, {}
    for ix, (field, body) in enumerate(zip(fields, bodies)):
        # 过滤弱匹配。阈值只为这组中文演示题设定。
        if len(query.keys() & body.keys()) < min(2, len(query)):
            continue
        similarity = cosine(query, body)
        if similarity < 0.16:
            continue
        cos[ix] = similarity
        length_penalty = k1 * (1 - b + b * lengths[ix] / avg)
        bm[ix] = sum(
            math.log1p((len(rows) - freq[term] + 0.5) / (freq[term] + 0.5))
            * (k1 + 1) * field[term] / (field[term] + length_penalty)
            for term in query if term in field
        )
    return sorted(bm, key=bm.get, reverse=True), sorted(cos, key=cos.get, reverse=True)


def fuse(*rankings):
    """以片段序号关联各路名次，排名从 1 开始。同一列表中的重复项只贡献一次。"""
    scores = Counter()
    for ranking in rankings:
        for rank, ix in enumerate(dict.fromkeys(ranking), 1):
            scores[ix] += 1 / (RRF_K + rank)
    return sorted(scores, key=lambda ix: (-scores[ix], ix))


def preview(desk, uid, question, model=None):
    """只读业务预览。独立于多轮 /ask，返回授权原文和最多五段候选。"""
    start = perf_counter()
    question = clean(question, 500)
    with desk.as_user(uid, write=False) as (db, user):
        initial = scope(user)
        rows = visible(db, user)
    rankings = list(sparse_rankings(question, rows))
    mode, draft = "offline", None
    if model and rows:
        if len(rows) > LOCAL_LIMIT:
            mode = "capacity_fallback"
        else:
            try:
                rankings.append(model.semantic(question, [r["body"] for r in rows]))
                mode = "local"
            except ModelUnavailable:
                mode = "embedding_fallback"
    hits = [rows[i] for i in fuse(*rankings)[:5]]
    sources = [dict(document_id=row["id"], title=row["title"], version=row["version"],
                    chunk=row["chunk"], quote=row["body"]) for row in hits]
    if hits and mode == "local":
        with desk.as_user(uid, write=False) as (db, user):
            check_snapshot(db, user, initial, rows)
        try:
            draft = model.generate(question, [source["quote"] for source in sources])
        except ModelUnavailable:
            mode = "generation_fallback"
    # 恢复事务后复核可见数据，拒绝把旧片段作为新结果发出。
    with desk.as_user(uid) as (db, user):
        check_snapshot(db, user, initial, rows)
        audit(db, user, "preview_" + mode, hits[0]["id"] if hits else 0)
    return {
        "answer": hits[0]["body"] if hits else ABSTAIN,
        "sources": sources, "draft": draft, "mode": mode,
        "elapsed_ms": round((perf_counter() - start) * 1000, 2),
    }
