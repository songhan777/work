-- 第 17.3 节 • 仅在独立 PostgreSQL 17 实验库运行。全文件在同一条新连接内执行。
-- 只创建会话级临时表。重复时间戳用于检查游标边界是否会漏掉同一毫秒的订单。
BEGIN;
SET LOCAL statement_timeout = '20s';
SET LOCAL TIME ZONE 'UTC';
CREATE TEMP TABLE case_history (
  id uuid NOT NULL, "userId" uuid NOT NULL, status text NOT NULL,
  "createdAt" timestamptz(3) NOT NULL, "totalCents" int NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.case_history
SELECT lpad(i::text,32,'0')::uuid,
       '00000000-0000-4000-8000-000000000001'::uuid, 'PENDING',
       TIMESTAMPTZ '2026-10-01 00:00:00+00' + (i / 13) * INTERVAL '1 millisecond', 2500
FROM generate_series(1,100050) AS rows(i);
CREATE INDEX case_history_sort
  ON pg_temp.case_history ("userId", "createdAt" DESC, id DESC);
ANALYZE pg_temp.case_history;

-- A 和 B 在同一快照比较，输出两个计划。边界为上页末行，取一次即可。
CREATE TEMP VIEW case_a AS
SELECT id, status, "createdAt", "totalCents" FROM pg_temp.case_history
WHERE "userId" = '00000000-0000-4000-8000-000000000001'
ORDER BY "createdAt" DESC, id DESC LIMIT 20 OFFSET 100000;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pg_temp.case_a;

DO $lab$
DECLARE
  edge record;
  item record;
  ids_a uuid[];
  ids_b uuid[];
BEGIN
  SELECT "createdAt", id INTO STRICT edge FROM pg_temp.case_history
  WHERE "userId" = '00000000-0000-4000-8000-000000000001'
  ORDER BY "createdAt" DESC, id DESC LIMIT 1 OFFSET 99999;
  RAISE NOTICE 'cursor = (%, %)', edge."createdAt", edge.id;
  EXECUTE format($q$
    CREATE TEMP VIEW case_b AS
    SELECT id, status, "createdAt", "totalCents" FROM pg_temp.case_history
    WHERE "userId" = '00000000-0000-4000-8000-000000000001'
      AND ("createdAt",id) < (%L::timestamptz,%L::uuid)
    ORDER BY "createdAt" DESC, id DESC LIMIT 20
  $q$,edge."createdAt",edge.id);
  FOR item IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pg_temp.case_b' LOOP
    RAISE NOTICE '%', item."QUERY PLAN";
  END LOOP;
  ids_a := ARRAY(SELECT id FROM pg_temp.case_a ORDER BY "createdAt" DESC, id DESC);
  ids_b := ARRAY(SELECT id FROM pg_temp.case_b ORDER BY "createdAt" DESC, id DESC);
  IF cardinality(ids_a) <> 20 OR ids_a IS DISTINCT FROM ids_b OR edge.id = ANY(ids_b) THEN
    RAISE EXCEPTION 'page mismatch';
  END IF;
  RAISE NOTICE 'PASS: same 20 IDs in order';
END
$lab$;
ROLLBACK;
