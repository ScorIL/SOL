BEGIN;

CREATE TABLE IF NOT EXISTS feature_flag (
  key text PRIMARY KEY CHECK (length(key) > 0 AND length(key) <= 128),

  enabled boolean NOT NULL,

  description text,

  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE feature_flag IS 'Runtime toggles merged with FEATURE_FLAGS env; DB row overrides env default for the same key when present.';

ALTER TABLE app_user ADD COLUMN IF NOT EXISTS deployment_tier text NOT NULL DEFAULT 'production';

ALTER TABLE venue ADD COLUMN IF NOT EXISTS deployment_tier text NOT NULL DEFAULT 'production';

ALTER TABLE order_session ADD COLUMN IF NOT EXISTS deployment_tier text NOT NULL DEFAULT 'production';

ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_deployment_tier_chk;
ALTER TABLE app_user ADD CONSTRAINT app_user_deployment_tier_chk
  CHECK (deployment_tier IN ('production','staging','qa','development'));

ALTER TABLE venue DROP CONSTRAINT IF EXISTS venue_deployment_tier_chk;
ALTER TABLE venue ADD CONSTRAINT venue_deployment_tier_chk
  CHECK (deployment_tier IN ('production','staging','qa','development'));

ALTER TABLE order_session DROP CONSTRAINT IF EXISTS order_session_deployment_tier_chk;
ALTER TABLE order_session ADD CONSTRAINT order_session_deployment_tier_chk
  CHECK (deployment_tier IN ('production','staging','qa','development'));

CREATE INDEX IF NOT EXISTS venue_deployment_tier_idx ON venue(deployment_tier);
CREATE INDEX IF NOT EXISTS order_session_deployment_tier_idx ON order_session(deployment_tier);
CREATE INDEX IF NOT EXISTS app_user_deployment_tier_idx ON app_user(deployment_tier);

COMMENT ON COLUMN app_user.deployment_tier IS 'Row scope: API must filter by SOL_DEPLOYMENT_TIER so qa/dev rows stay out of prod traffic.';
COMMENT ON COLUMN venue.deployment_tier IS 'Row scope: qa/dev fixtures vs production-visible venues.';
COMMENT ON COLUMN order_session.deployment_tier IS 'Row scope: mirrored from deployment or venue policy.';

COMMIT;
