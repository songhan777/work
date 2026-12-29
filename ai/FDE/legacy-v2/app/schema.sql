-- id 是跨租户唯一的用户标识。部门迁移时，旧会话不会自动跟随。
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    tenant TEXT NOT NULL,
    dept TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('employee','reviewer'))
);
CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY,
    tenant TEXT NOT NULL,
    dept TEXT NOT NULL,
    title TEXT NOT NULL,
    version INTEGER NOT NULL,
    UNIQUE(tenant, dept, title, version)
);
CREATE TABLE IF NOT EXISTS chunks (
    document_id INTEGER NOT NULL REFERENCES documents(id),
    chunk INTEGER NOT NULL,
    body TEXT NOT NULL,
    embedding TEXT NOT NULL,
    PRIMARY KEY(document_id, chunk)
);
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL REFERENCES users(id),
    tenant TEXT NOT NULL,
    dept TEXT NOT NULL
);
-- 只存引用，不留用户问题和回答副本。
CREATE TABLE IF NOT EXISTS turns (
    id INTEGER PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    document_id INTEGER,
    chunk INTEGER,
    FOREIGN KEY(document_id, chunk) REFERENCES chunks(document_id, chunk)
);
CREATE INDEX IF NOT EXISTS turn_history ON turns(session_id,id);
CREATE TABLE IF NOT EXISTS feedback (
    turn_id INTEGER PRIMARY KEY REFERENCES turns(id),
    helpful INTEGER NOT NULL CHECK(helpful IN (0,1))
);
CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY,
    tenant TEXT NOT NULL,
    dept TEXT NOT NULL,
    owner TEXT NOT NULL REFERENCES users(id),
    summary TEXT NOT NULL,
    idem TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')),
    reviewer TEXT REFERENCES users(id),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant,dept,owner,idem),
    CHECK(reviewer IS NULL OR reviewer <> owner)
);
CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY,
    request_id INTEGER NOT NULL UNIQUE REFERENCES requests(id),
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY,
    tenant TEXT NOT NULL,
    dept TEXT NOT NULL,
    actor TEXT NOT NULL REFERENCES users(id),
    action TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    trace TEXT NOT NULL,
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- V2 新增技术表。已批准的历史工单不自动重发，避免向下游重复写入。
CREATE TABLE IF NOT EXISTS outbox (
    event_id TEXT PRIMARY KEY,
    ticket_id INTEGER NOT NULL UNIQUE REFERENCES tickets(id),
    state TEXT NOT NULL DEFAULT 'ready'
        CHECK(state IN ('ready','leased','delivered','parked')),
    attempts INTEGER NOT NULL DEFAULT 0,
    available_at INTEGER NOT NULL DEFAULT 0,
    lease TEXT,
    receipt TEXT
);
CREATE INDEX IF NOT EXISTS outbox_ready ON outbox(state,available_at);
