BEGIN;

-- Total compensation pool for the offer (minor units, venue currency). NULL = unlimited.
ALTER TABLE offer
  ADD COLUMN IF NOT EXISTS budget_total_minor integer,
  ADD COLUMN IF NOT EXISTS budget_committed_minor integer NOT NULL DEFAULT 0;

ALTER TABLE offer
  DROP CONSTRAINT IF EXISTS offer_budget_total_minor_chk;

ALTER TABLE offer
  ADD CONSTRAINT offer_budget_total_minor_chk
  CHECK (budget_total_minor IS NULL OR budget_total_minor > 0);

ALTER TABLE offer
  DROP CONSTRAINT IF EXISTS offer_budget_committed_minor_chk;

ALTER TABLE offer
  ADD CONSTRAINT offer_budget_committed_minor_chk
  CHECK (budget_committed_minor >= 0);

COMMENT ON COLUMN offer.budget_total_minor IS 'Max total compensation across all tier slots; NULL = unlimited.';
COMMENT ON COLUMN offer.budget_committed_minor IS 'Sum of compensation_minor reserved by active claims.';

-- Per-tier capacity and payout (e.g. max 5× Tier5 @ $50).
CREATE TABLE IF NOT EXISTS offer_tier_rule (
  offer_id uuid NOT NULL REFERENCES offer(id) ON DELETE CASCADE,
  customer_tier integer NOT NULL CHECK (customer_tier >= 0),
  max_claims integer NOT NULL CHECK (max_claims > 0),
  compensation_minor integer NOT NULL CHECK (compensation_minor > 0),
  PRIMARY KEY (offer_id, customer_tier)
);

CREATE INDEX IF NOT EXISTS offer_tier_rule_offer_id_idx ON offer_tier_rule(offer_id);

-- Snapshot tier + reserved payout on each claim.
ALTER TABLE offer_claim
  ADD COLUMN IF NOT EXISTS customer_tier integer,
  ADD COLUMN IF NOT EXISTS compensation_minor integer,
  ADD COLUMN IF NOT EXISTS currency text;

ALTER TABLE offer_claim
  DROP CONSTRAINT IF EXISTS offer_claim_compensation_minor_chk;

ALTER TABLE offer_claim
  ADD CONSTRAINT offer_claim_compensation_minor_chk
  CHECK (compensation_minor IS NULL OR compensation_minor > 0);

COMMIT;
