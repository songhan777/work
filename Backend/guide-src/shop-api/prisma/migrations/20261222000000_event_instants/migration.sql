-- Fresh labs or prior lab rows whose timestamp fields represent UTC only.
-- Verify old writers before adapting this conversion to any populated database.
BEGIN;
ALTER TABLE "Order"
  ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';
ALTER TABLE "Outbox"
  ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
  ALTER COLUMN "sentAt" TYPE TIMESTAMPTZ(3) USING "sentAt" AT TIME ZONE 'UTC';
COMMIT;
