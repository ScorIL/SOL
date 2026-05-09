-- Renames deployment_tier → data_scope; values real | qa | dev.
-- Drop CHECK first so UPDATE can rewrite legacy labels.

BEGIN;

ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_deployment_tier_chk;
ALTER TABLE venue DROP CONSTRAINT IF EXISTS venue_deployment_tier_chk;
ALTER TABLE order_session DROP CONSTRAINT IF EXISTS order_session_deployment_tier_chk;

UPDATE app_user SET deployment_tier = CASE deployment_tier
  WHEN 'production' THEN 'real'
  WHEN 'staging' THEN 'qa'
  WHEN 'qa' THEN 'qa'
  WHEN 'development' THEN 'dev'
  ELSE 'real'
END;

UPDATE venue SET deployment_tier = CASE deployment_tier
  WHEN 'production' THEN 'real'
  WHEN 'staging' THEN 'qa'
  WHEN 'qa' THEN 'qa'
  WHEN 'development' THEN 'dev'
  ELSE 'real'
END;

UPDATE order_session SET deployment_tier = CASE deployment_tier
  WHEN 'production' THEN 'real'
  WHEN 'staging' THEN 'qa'
  WHEN 'qa' THEN 'qa'
  WHEN 'development' THEN 'dev'
  ELSE 'real'
END;

ALTER TABLE app_user RENAME COLUMN deployment_tier TO data_scope;
ALTER TABLE venue RENAME COLUMN deployment_tier TO data_scope;
ALTER TABLE order_session RENAME COLUMN deployment_tier TO data_scope;

ALTER TABLE app_user ADD CONSTRAINT app_user_data_scope_chk
  CHECK (data_scope IN ('real','qa','dev'));
ALTER TABLE venue ADD CONSTRAINT venue_data_scope_chk
  CHECK (data_scope IN ('real','qa','dev'));
ALTER TABLE order_session ADD CONSTRAINT order_session_data_scope_chk
  CHECK (data_scope IN ('real','qa','dev'));

DROP INDEX IF EXISTS venue_deployment_tier_idx;
DROP INDEX IF EXISTS order_session_deployment_tier_idx;
DROP INDEX IF EXISTS app_user_deployment_tier_idx;

CREATE INDEX IF NOT EXISTS venue_data_scope_idx ON venue(data_scope);
CREATE INDEX IF NOT EXISTS order_session_data_scope_idx ON order_session(data_scope);
CREATE INDEX IF NOT EXISTS app_user_data_scope_idx ON app_user(data_scope);

COMMENT ON COLUMN app_user.data_scope IS 'Entity slice: real | qa | dev. Visibility = JWT sol_ds × optional DATA_SCOPE_CAP.';
COMMENT ON COLUMN venue.data_scope IS 'Same as app_user.data_scope for this venue row.';
COMMENT ON COLUMN order_session.data_scope IS 'Lineage / venue policy.';

ALTER TABLE app_user ALTER COLUMN data_scope SET DEFAULT 'real';
ALTER TABLE venue ALTER COLUMN data_scope SET DEFAULT 'real';
ALTER TABLE order_session ALTER COLUMN data_scope SET DEFAULT 'real';

COMMIT;
