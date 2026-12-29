"""显式、可重复创建指定维度 HNSW。由迁移角色运行，API 永不执行 DDL。"""

from __future__ import annotations

import os
import re


def dimension(value: int | str) -> int:
    if type(value) not in (str, int) or not re.fullmatch(r"[1-9][0-9]{0,3}", str(value)):
        raise ValueError("HNSW 维度必须为 1 至 2000 的十进制整数")
    dim = int(value)
    if not 1 <= dim <= 2000:
        raise ValueError("HNSW vector 索引只支持 1 至 2000 维")
    return dim


def expression(value: int, *, query: bool = False) -> str:
    """索引与查询复用相同表达式。CASE 保证其他维度无法进入固定维度转换。"""
    dim = dimension(value)
    col = "c.embedding" if query else "embedding"
    return f"((CASE WHEN vector_dims({col})={dim} THEN {col} END)::vector({dim}))"


def index_sql(value: int) -> str:
    dim = dimension(value)
    return (
        f"CREATE INDEX CONCURRENTLY IF NOT EXISTS chunks_cos_d{dim}_hnsw "
        f"ON public.chunks USING hnsw ({expression(dim)} vector_cosine_ops) "
        f"WHERE vector_dims(embedding)={dim}"
    )


def build():
    import psycopg

    from .db import options

    dim = dimension(os.getenv("EMBED_DIM", "768"))
    name = f"chunks_cos_d{dim}_hnsw"
    with psycopg.connect(**options(elevated=True), autocommit=True) as conn:
        conn.execute("SET search_path TO pg_catalog, public")
        conn.execute("SET statement_timeout = '60min'")
        conn.execute("SET lock_timeout = '30s'")
        conn.execute("SELECT pg_advisory_lock(3389976)")
        conn.execute(index_sql(dim))
        info = conn.execute(
            """SELECT i.indisvalid AND i.indisready AS valid, am.amname, pg_get_indexdef(i.indexrelid) AS ddl
               FROM pg_index i JOIN pg_class idx ON idx.oid=i.indexrelid
               JOIN pg_am am ON am.oid=idx.relam
               WHERE i.indexrelid=to_regclass(%s) AND i.indrelid='public.chunks'::regclass""",
            ("public." + name,),
        ).fetchone()
        if (
            not info
            or not info["valid"]
            or info["amname"] != "hnsw"
            or "vector_cosine_ops" not in info["ddl"]
            or f"vector({dim})" not in info["ddl"]
        ):
            raise RuntimeError(f"请核对 {name} 的构建状态和定义，脚本不会删除同名对象")
        conn.execute("ANALYZE public.chunks")
        print("ready", name)
        print(info["ddl"])


if __name__ == "__main__":
    build()
