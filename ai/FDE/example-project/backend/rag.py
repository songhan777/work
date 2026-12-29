"""受限检索。调用者在事务中设置 RLS，模型等待期间仍应配置有限的租约和超时。"""

from __future__ import annotations

import json
import math
import os
import re
import unicodedata
from collections import Counter

from . import models, vector_index
from .extract import ExtractionError, clean

CHUNK_LEN = 360
OVERLAP = 48
MAX_PARTS = 500
CANDIDATES = 24
TOP_K = 5
RRF_K = 60
_CJK = r"[\u3400-\u9fff\uf900-\ufaff]"
_WORDS = re.compile(_CJK + r"+|[a-z0-9]+(?:[-_.][a-z0-9]+)*")
_SKIP = frozenset(
    "哪些 什么 如何 多少 需要 怎么 怎样 是否 请问 办理 请帮 帮我 应该 可以 有什 么是 哪些 需要 请告 告诉 诉我 的是 是什 的时 时候 一下 哪个 the a is are to of for what do how and".split()
)


def rewrite(question: str, history: list[dict]) -> str:
    """仅补全显式指代，使用一个历史问题，不使用过期答案拼接新依据。"""
    q = question.strip()
    if history and re.match(
        r"^(那[么个]?|这个|这样|上述|接着|还有|继续|它|之后|然后)|[呢]([？?！!。])?$", q
    ):
        q = history[-1]["question"][:160] + "\n" + q
    return q


def split_text(text: str) -> list[str]:
    """保留短段，优先在标点处分块。长行按字符窗口滚动，避免丢失无标点的正文。"""
    text = clean(text)
    result = []
    start = 0
    while start < len(text):
        end = min(start + CHUNK_LEN, len(text))
        if end < len(text):
            lo = start + CHUNK_LEN // 2
            mark = max(text.rfind(c, lo, end) for c in "\n。！？；!?")
            if mark >= 0:
                end = mark + 1
        content = text[start:end].strip()
        if content:
            result.append(content)
        if len(result) > MAX_PARTS:
            raise ExtractionError("正文超过 500 个片段，请按章节拆分")
        if end == len(text):
            break
        start = end - OVERLAP
    if not result:
        raise ExtractionError("文档没有可索引的正文")
    return result


def terms(text: str) -> list[str]:
    result = []
    for word in _WORDS.findall(unicodedata.normalize("NFKC", text).casefold()):
        if re.fullmatch(_CJK + "+", word):
            result.extend(word[i : i + 2] for i in range(len(word) - 1))
        elif len(word) <= 64:
            result.append(word)
    return [t for t in result if t not in _SKIP]


def prepare(text: str, tenant_id: str, department_id: str, cache) -> list[dict]:
    cfg = models.settings()
    pieces = split_text(text)
    vectors = models.embed(cfg, pieces, tenant_id, department_id, cache)
    return [
        {
            "content": piece,
            "tokens": sorted(set(terms(piece))),
            "embedding": vec,
            "embedding_model": cfg.namespace,
        }
        for piece, vec in zip(pieces, vectors, strict=True)
    ]


# 第一层以租户、部门、ready 版本限定。第二层为 chunks 的 PostgreSQL RLS。
_SELECT = """
    SELECT c.id AS chunk_id, d.id AS document_id, c.ordinal, d.version, d.title, c.content AS quote,
"""
_FROM = """
    FROM chunks c
    JOIN documents d ON d.id=c.document_id AND d.tenant_id=c.tenant_id AND d.department_id=c.department_id
    WHERE c.tenant_id=%s AND c.department_id=%s AND d.status='ready'
"""


def _lexical(conn, tenant, dept, query):
    words = sorted(set(terms(query)))[:128]
    if not words:
        return []
    # GIN 命中后以词项覆盖度截取候选，在小候选集内再计算 TF 和长度归一化。
    sql = (
        _SELECT
        + """
        (SELECT COUNT(*) FROM unnest(c.tokens) AS t(term)
         WHERE t.term=ANY(%s::text[])) AS matches
    """
        + _FROM
        + """
        AND c.tokens && %s::text[]
        ORDER BY matches DESC, c.document_id DESC, c.ordinal ASC LIMIT %s
    """
    )
    rows = conn.execute(sql, (words, tenant, dept, words, CANDIDATES)).fetchall()
    rows = [r for r in rows if r["matches"] >= (2 if len(words) >= 3 else 1)]
    if not rows:
        return []
    counters = [Counter(terms(r["quote"])) for r in rows]
    avg = sum(sum(c.values()) for c in counters) / len(rows) or 1
    df = Counter(t for c in counters for t in c)
    for row, tf in zip(rows, counters, strict=True):
        penalty = 1.2 * (0.25 + 0.75 * sum(tf.values()) / avg)
        row["bm25"] = sum(
            math.log(1 + (len(rows) - df[t] + 0.5) / (df[t] + 0.5)) * 2.2 * tf[t] / (tf[t] + penalty)
            for t in words
            if t in tf
        )
    return sorted(rows, key=lambda r: -r["bm25"])


def _semantic(conn, tenant, dept, vector, cfg):
    mode = os.getenv("VECTOR_INDEX", "exact")
    encoded = json.dumps(vector, allow_nan=False)
    if mode == "hnsw":
        dim = vector_index.dimension(cfg.dim)
        expr = vector_index.expression(dim, query=True)
        # pgvector 0.8+ 在授权过滤后继续扫描，仍受扫描预算限制。
        conn.execute("""
            SELECT set_config('hnsw.iterative_scan','strict_order',true)
            FROM pg_extension
            WHERE extname='vector'
              AND (split_part(extversion,'.',1)::int, split_part(extversion,'.',2)::int) >= (0,8)
        """)
        sql = (
            _SELECT
            + f"{expr} <=> %s::vector({dim}) AS distance "
            + _FROM
            + f"""
            AND vector_dims(c.embedding)={dim} AND c.embedding_model=%s
            ORDER BY distance ASC LIMIT %s
        """
        )
        params = (encoded, tenant, dept, cfg.namespace, CANDIDATES)
    elif mode == "exact":
        # 精确检索，显式 CASE 屏蔽混合维度下不合法的距离计算。
        sql = (
            _SELECT
            + """
            CASE WHEN vector_dims(c.embedding)=%s THEN c.embedding <=> %s::vector END AS distance
        """
            + _FROM
            + """
            AND c.embedding_model=%s AND c.embedding IS NOT NULL
            ORDER BY distance ASC NULLS LAST, c.document_id DESC, c.ordinal ASC LIMIT %s
        """
        )
        params = (cfg.dim, encoded, tenant, dept, cfg.namespace, CANDIDATES)
    else:
        raise ValueError("VECTOR_INDEX 必须是 exact 或 hnsw")
    rows = conn.execute(sql, params).fetchall()
    return [r for r in rows if r["distance"] is not None and 1 - r["distance"] >= cfg.minimum]


def fuse(*rankings):
    scores, by_id = Counter(), {}
    for rows in rankings:
        seen = set()
        for rank, r in enumerate(rows, 1):
            key = r["chunk_id"]
            if key not in seen:
                seen.add(key)
                by_id[key] = r
                scores[key] += 1 / (RRF_K + rank)
    result = []
    for key in sorted(by_id, key=lambda k: (-scores[k], -by_id[k]["document_id"], by_id[k]["ordinal"])):
        row = by_id[key]
        out = {k: row[k] for k in ("chunk_id", "document_id", "ordinal", "version", "title", "quote")}
        out["score"] = round(scores[key], 8)
        result.append(out)
    return result


def search(conn, tenant_id: str, department_id: str, question: str, cache) -> list[dict]:
    """不改变事务或连接设置。重排只接收经过数据库授权的候选正文。"""
    cfg = models.settings()
    lex = _lexical(conn, tenant_id, department_id, question)
    if cfg.provider == "extractive":
        return fuse(lex)[:TOP_K]
    (vector,) = models.embed(cfg, [question], tenant_id, department_id, cache)
    dense = _semantic(conn, tenant_id, department_id, vector, cfg)
    candidates = fuse(lex, dense)[:12]
    return models.rerank(cfg, question, candidates)[:TOP_K]
