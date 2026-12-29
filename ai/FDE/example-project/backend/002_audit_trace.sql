ALTER TABLE audit ADD COLUMN trace_id text;
CREATE INDEX audit_trace ON audit(trace_id) WHERE trace_id IS NOT NULL;
