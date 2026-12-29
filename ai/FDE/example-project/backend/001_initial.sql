CREATE TABLE users (
 id bigserial PRIMARY KEY, tenant_id text NOT NULL, department_id text NOT NULL,
 username text NOT NULL, password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('admin','reviewer','member')),
 active boolean NOT NULL DEFAULT true, epoch integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(tenant_id,username), UNIQUE(id,tenant_id,department_id)
);
CREATE TABLE documents (
 id bigserial PRIMARY KEY, tenant_id text NOT NULL, department_id text NOT NULL, title text NOT NULL,
 version integer NOT NULL, filename text NOT NULL, payload bytea, status text NOT NULL DEFAULT 'queued'
 CHECK(status IN ('queued','processing','ready','retired','failed')),
 created_by bigint NOT NULL REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(),
 error text, chunk_count int NOT NULL DEFAULT 0, attempts int NOT NULL DEFAULT 0, lease uuid,
 available_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,department_id,title,version),
 UNIQUE(id,tenant_id,department_id)
);
CREATE UNIQUE INDEX one_ready ON documents(tenant_id,department_id,title) WHERE status='ready';
CREATE INDEX pending_docs ON documents(available_at) WHERE status IN ('processing','queued');
CREATE TABLE chunks (
 id bigserial PRIMARY KEY, tenant_id text NOT NULL, department_id text NOT NULL, document_id bigint NOT NULL,
 ordinal int NOT NULL, content text NOT NULL, tokens text[] NOT NULL, embedding vector, embedding_model text,
 UNIQUE(document_id,ordinal),
 FOREIGN KEY(document_id,tenant_id,department_id) REFERENCES documents(id,tenant_id,department_id) ON DELETE CASCADE
);
CREATE INDEX scope_chunks ON chunks(tenant_id,department_id,embedding_model);
CREATE INDEX lexical ON chunks USING gin(tokens);
ALTER TABLE chunks ENABLE ROW LEVEL SECURITY;
CREATE POLICY chunk_scope ON chunks USING (
 tenant_id=current_setting('app.tenant',true) AND department_id=current_setting('app.department',true)
) WITH CHECK (
 tenant_id=current_setting('app.tenant',true) AND department_id=current_setting('app.department',true)
);
CREATE TABLE sessions (
 id bigserial PRIMARY KEY, tenant_id text NOT NULL, department_id text NOT NULL, owner bigint NOT NULL,
 title text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner,tenant_id,department_id) REFERENCES users(id,tenant_id,department_id)
);
CREATE INDEX my_sessions ON sessions(owner,id DESC);
CREATE TABLE turns (
 id bigserial PRIMARY KEY, session_id bigint NOT NULL REFERENCES sessions, question text NOT NULL,
 answer text NOT NULL, sources jsonb NOT NULL, model text NOT NULL, mode text NOT NULL,
 input_tokens int NOT NULL, output_tokens int NOT NULL, cost numeric(18,8) NOT NULL,
 helpful boolean, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX by_session ON turns(session_id,id);
CREATE TABLE requests (
 id bigserial PRIMARY KEY,tenant_id text NOT NULL,department_id text NOT NULL,owner bigint NOT NULL,
 summary text NOT NULL, idem text NOT NULL, status text NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','approved','rejected')), reviewer bigint, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner,tenant_id,department_id) REFERENCES users(id,tenant_id,department_id),
 FOREIGN KEY(reviewer,tenant_id,department_id) REFERENCES users(id,tenant_id,department_id),
 UNIQUE(owner,idem), CHECK(reviewer IS NULL OR reviewer<>owner)
);
CREATE INDEX by_department ON requests(tenant_id,department_id,id DESC);
CREATE TABLE outbox (
 event_id uuid PRIMARY KEY,request_id bigint NOT NULL UNIQUE REFERENCES requests,
 state text NOT NULL CHECK(state IN ('disabled','ready','leased','delivered','parked','legacy')),
 available_at timestamptz NOT NULL DEFAULT now(), lease uuid, attempts int NOT NULL DEFAULT 0,receipt text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pending_events ON outbox(available_at) WHERE state IN ('ready','leased');
CREATE TABLE audit (
 id bigserial PRIMARY KEY,tenant_id text NOT NULL,department_id text NOT NULL,username text NOT NULL,
 action text NOT NULL, object_id bigint, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_scope ON audit(tenant_id,id DESC);
CREATE TABLE legacy_imports(tenant_id text PRIMARY KEY, fingerprint text NOT NULL, created_at timestamptz DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON users,documents,sessions,turns,requests,outbox TO beichen_app;
GRANT SELECT,INSERT,DELETE ON chunks TO beichen_app;
GRANT SELECT,INSERT ON audit TO beichen_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO beichen_app;
