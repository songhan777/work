-- 仅向量适配器使用，独立空数据库初始化一次。由迁移角色执行。
BEGIN;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE rag_chunks (
    tenant text NOT NULL,
    dept text NOT NULL,
    model text NOT NULL,
    title text NOT NULL,
    version int NOT NULL CHECK (version > 0),
    chunk int NOT NULL CHECK (chunk > 0),
    body text NOT NULL,
    embedding vector(1536) NOT NULL,
    PRIMARY KEY(tenant,dept,model,title,version,chunk)
);
ALTER TABLE rag_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_chunks FORCE ROW LEVEL SECURITY;
CREATE POLICY department ON rag_chunks USING (
    tenant = current_setting('beichen.tenant', true)
    AND dept = current_setting('beichen.dept', true)
) WITH CHECK (
    tenant = current_setting('beichen.tenant', true)
    AND dept = current_setting('beichen.dept', true)
);
-- 给预先创建的受限应用角色授权。不要用数据库所有者运行 Python。
GRANT USAGE ON SCHEMA public TO beichen_app;
GRANT SELECT, INSERT ON rag_chunks TO beichen_app;
COMMIT;
