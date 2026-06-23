BEGIN;

-- Customer loyalty / eligibility tier (MVP integer ladder).
ALTER TABLE app_user
  ADD COLUMN IF NOT EXISTS customer_tier integer NOT NULL DEFAULT 0;

ALTER TABLE app_user
  DROP CONSTRAINT IF EXISTS app_user_customer_tier_chk;

ALTER TABLE app_user
  ADD CONSTRAINT app_user_customer_tier_chk CHECK (customer_tier >= 0);

-- Offer constraints visible to customers before claim.
ALTER TABLE offer
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS min_customer_tier integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS budget_cap_minor integer;

ALTER TABLE offer
  DROP CONSTRAINT IF EXISTS offer_min_customer_tier_chk;

ALTER TABLE offer
  ADD CONSTRAINT offer_min_customer_tier_chk CHECK (min_customer_tier >= 0);

ALTER TABLE offer
  DROP CONSTRAINT IF EXISTS offer_budget_cap_minor_chk;

ALTER TABLE offer
  ADD CONSTRAINT offer_budget_cap_minor_chk
  CHECK (budget_cap_minor IS NULL OR budget_cap_minor > 0);

COMMENT ON COLUMN offer.min_customer_tier IS 'Minimum app_user.customer_tier required to claim.';
COMMENT ON COLUMN offer.budget_cap_minor IS 'Minimum wallet balance (minor units, venue currency) required to claim.';

-- Customer takes a published offer, then activates → order_session.
CREATE TABLE IF NOT EXISTS offer_claim (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES offer(id) ON DELETE RESTRICT,
  customer_user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT,
  status text NOT NULL CHECK (status IN ('claimed', 'activated', 'cancelled')),
  order_session_id uuid REFERENCES order_session(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS offer_claim_customer_user_id_idx ON offer_claim(customer_user_id);
CREATE INDEX IF NOT EXISTS offer_claim_offer_id_idx ON offer_claim(offer_id);

CREATE UNIQUE INDEX IF NOT EXISTS offer_claim_active_per_customer_offer_uniq
  ON offer_claim(offer_id, customer_user_id)
  WHERE status IN ('claimed', 'activated');

ALTER TABLE order_session
  ADD COLUMN IF NOT EXISTS offer_id uuid REFERENCES offer(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS offer_claim_id uuid REFERENCES offer_claim(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS order_session_offer_id_idx ON order_session(offer_id);

COMMIT;
