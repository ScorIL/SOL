-- 001_init.sql
-- Minimal MVP schema: users, venues, order_sessions, wallet_ledger, event_outbox
-- Timestamps are stored as timestamptz (UTC), venue timezone stored separately.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users
CREATE TABLE IF NOT EXISTS app_user (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  role text NOT NULL CHECK (role IN ('customer','venue_owner','venue_staff','moderator')),

  -- i18n
  locale text NOT NULL DEFAULT 'ru' CHECK (locale IN ('ru','en')),

  -- currency preference (ISO 4217). For MVP store as text.
  currency text NOT NULL DEFAULT 'RUB',

  created_at timestamptz NOT NULL DEFAULT now()
);

-- Venues
CREATE TABLE IF NOT EXISTS venue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,

  name text NOT NULL,

  -- Timezone is IANA, e.g. Europe/Moscow
  timezone text NOT NULL,

  -- Venue base currency (ISO 4217)
  currency text NOT NULL DEFAULT 'RUB',

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS venue_owner_user_id_idx ON venue(owner_user_id);

-- Order sessions (activation / redemption flow)
CREATE TABLE IF NOT EXISTS order_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,
  venue_id uuid NOT NULL REFERENCES venue(id) ON DELETE RESTRICT,

  status text NOT NULL CHECK (status IN ('created','confirmed','cancelled','expired')),

  -- Server-authoritative amounts
  currency text NOT NULL,
  -- Minor units
  subtotal_minor integer,
  discount_minor integer,
  total_minor integer,
  paid_by_bonus_minor integer,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_session_customer_user_id_idx ON order_session(customer_user_id);
CREATE INDEX IF NOT EXISTS order_session_venue_id_idx ON order_session(venue_id);

-- Wallet ledger (append-only journal)
CREATE TABLE IF NOT EXISTS wallet_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,

  type text NOT NULL CHECK (type IN ('bonus_credit','bonus_debit','social_reward','order_payment','admin_adjustment')),

  currency text NOT NULL,
  amount_minor integer NOT NULL,

  -- Optional link to order session
  order_session_id uuid REFERENCES order_session(id) ON DELETE SET NULL,

  -- Idempotency: caller-provided unique key (optional but recommended)
  idempotency_key text,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_ledger_user_id_created_at_idx ON wallet_ledger(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS wallet_ledger_user_id_idempotency_key_uniq
  ON wallet_ledger(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- Outbox: record domain events transactionally with DB updates
CREATE TABLE IF NOT EXISTS event_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- e.g. wallet_ledger_posted, order_session_updated
  type text NOT NULL,

  -- JSON payload should contain minimal identifiers: entityId, userId/venueId, etc.
  payload jsonb NOT NULL,

  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','failed')),

  -- Optional for dedupe across retries
  dedupe_key text,

  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  last_error text
);

CREATE INDEX IF NOT EXISTS event_outbox_status_created_at_idx ON event_outbox(status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS event_outbox_dedupe_key_uniq
  ON event_outbox(dedupe_key)
  WHERE dedupe_key IS NOT NULL;

COMMIT;

