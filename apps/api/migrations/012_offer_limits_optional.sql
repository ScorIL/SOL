BEGIN;

-- Offer-wide caps (all NULL = no offer-level limit; tier rules may still cap).
ALTER TABLE offer
  ADD COLUMN IF NOT EXISTS max_total_claims integer;

ALTER TABLE offer
  DROP CONSTRAINT IF EXISTS offer_max_total_claims_chk;

ALTER TABLE offer
  ADD CONSTRAINT offer_max_total_claims_chk
  CHECK (max_total_claims IS NULL OR max_total_claims > 0);

COMMENT ON COLUMN offer.max_total_claims IS 'Max active claims across all tiers; NULL = unlimited.';
COMMENT ON COLUMN offer.budget_total_minor IS 'Max total compensation committed; NULL = unlimited.';

-- Per-tier: each limit is independent and optional.
ALTER TABLE offer_tier_rule
  ADD COLUMN IF NOT EXISTS max_budget_minor integer;

ALTER TABLE offer_tier_rule
  ALTER COLUMN max_claims DROP NOT NULL;

ALTER TABLE offer_tier_rule
  DROP CONSTRAINT IF EXISTS offer_tier_rule_max_claims_check;

ALTER TABLE offer_tier_rule
  DROP CONSTRAINT IF EXISTS offer_tier_rule_max_claims_chk;

ALTER TABLE offer_tier_rule
  ADD CONSTRAINT offer_tier_rule_max_claims_chk
  CHECK (max_claims IS NULL OR max_claims > 0);

ALTER TABLE offer_tier_rule
  DROP CONSTRAINT IF EXISTS offer_tier_rule_max_budget_minor_chk;

ALTER TABLE offer_tier_rule
  ADD CONSTRAINT offer_tier_rule_max_budget_minor_chk
  CHECK (max_budget_minor IS NULL OR max_budget_minor > 0);

COMMENT ON COLUMN offer_tier_rule.max_claims IS 'Max active claims for this tier; NULL = unlimited at tier level.';
COMMENT ON COLUMN offer_tier_rule.max_budget_minor IS 'Max compensation sum for this tier; NULL = unlimited at tier level.';

COMMIT;
