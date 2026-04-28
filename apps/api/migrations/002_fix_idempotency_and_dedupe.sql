-- 002_fix_idempotency_and_dedupe.sql
-- ON CONFLICT cannot target partial unique indexes. Use regular UNIQUE indexes
-- (NULL values are allowed and won't conflict with each other).

BEGIN;

-- wallet_ledger: replace partial unique index with full unique index
DROP INDEX IF EXISTS wallet_ledger_user_id_idempotency_key_uniq;
CREATE UNIQUE INDEX IF NOT EXISTS wallet_ledger_user_id_idempotency_key_uniq
  ON wallet_ledger(user_id, idempotency_key);

-- event_outbox: replace partial unique index with full unique index
DROP INDEX IF EXISTS event_outbox_dedupe_key_uniq;
CREATE UNIQUE INDEX IF NOT EXISTS event_outbox_dedupe_key_uniq
  ON event_outbox(dedupe_key);

COMMIT;

