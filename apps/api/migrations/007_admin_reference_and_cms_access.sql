-- Locale/currency catalogs, CMS RBAC storage, dashboard layout.
-- CMS enforcement lives in AuthorizationService; tables are storage only.

BEGIN;

-- ---------------------------------------------------------------------------
-- Locale & currency catalogs
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS locale_catalog (
  code text PRIMARY KEY CHECK (length(trim(code)) > 0),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS currency_catalog (
  code text PRIMARY KEY CHECK (length(code) = 3),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  minor_units smallint NOT NULL DEFAULT 2 CHECK (minor_units >= 0 AND minor_units <= 4),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO locale_catalog (code, name) VALUES
  ('ru', 'Russian'),
  ('en', 'English')
ON CONFLICT (code) DO NOTHING;

INSERT INTO currency_catalog (code, name, minor_units) VALUES
  ('RUB', 'Russian Ruble', 2),
  ('USD', 'US Dollar', 2)
ON CONFLICT (code) DO NOTHING;

-- Drop hardcoded locale CHECK before FK (values already ru/en).
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_locale_check;

ALTER TABLE app_user
  ADD CONSTRAINT app_user_locale_fk
  FOREIGN KEY (locale) REFERENCES locale_catalog(code);

ALTER TABLE app_user
  ADD CONSTRAINT app_user_currency_fk
  FOREIGN KEY (currency) REFERENCES currency_catalog(code);

ALTER TABLE venue
  ADD CONSTRAINT venue_currency_fk
  FOREIGN KEY (currency) REFERENCES currency_catalog(code);

-- ---------------------------------------------------------------------------
-- CMS access storage (RBAC)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS cms_role (
  id text PRIMARY KEY CHECK (length(trim(id)) > 0),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS cms_role_permission (
  role_id text NOT NULL REFERENCES cms_role(id) ON DELETE CASCADE,
  permission text NOT NULL CHECK (length(trim(permission)) > 0),
  PRIMARY KEY (role_id, permission)
);

CREATE TABLE IF NOT EXISTS cms_user_access (
  user_id uuid PRIMARY KEY REFERENCES app_user(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  dashboard_layout jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cms_user_role (
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  role_id text NOT NULL REFERENCES cms_role(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS cms_user_permission (
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  permission text NOT NULL CHECK (length(trim(permission)) > 0),
  effect text NOT NULL CHECK (effect IN ('allow', 'deny')),
  PRIMARY KEY (user_id, permission)
);

CREATE INDEX IF NOT EXISTS cms_user_role_user_id_idx ON cms_user_role(user_id);
CREATE INDEX IF NOT EXISTS cms_user_permission_user_id_idx ON cms_user_permission(user_id);

-- Roles
INSERT INTO cms_role (id, name, description) VALUES
  ('reader', 'Reader', 'Read-only CMS access'),
  ('support', 'Support', 'Operational support — read + write core entities'),
  ('dev_admin', 'Dev admin', 'Full CMS access including catalogs and ACL management')
ON CONFLICT (id) DO NOTHING;

-- reader permissions
INSERT INTO cms_role_permission (role_id, permission) VALUES
  ('reader', 'dashboard:read'),
  ('reader', 'users:read'),
  ('reader', 'venues:read'),
  ('reader', 'offers:read'),
  ('reader', 'catalog:read')
ON CONFLICT DO NOTHING;

-- support = reader + writes (no publish, catalog write, system widgets, cms access)
INSERT INTO cms_role_permission (role_id, permission) VALUES
  ('support', 'dashboard:read'),
  ('support', 'users:read'),
  ('support', 'users:write'),
  ('support', 'venues:read'),
  ('support', 'venues:write'),
  ('support', 'offers:read'),
  ('support', 'offers:write'),
  ('support', 'catalog:read')
ON CONFLICT DO NOTHING;

-- dev_admin = all permissions
INSERT INTO cms_role_permission (role_id, permission) VALUES
  ('dev_admin', 'dashboard:read'),
  ('dev_admin', 'users:read'),
  ('dev_admin', 'users:write'),
  ('dev_admin', 'venues:read'),
  ('dev_admin', 'venues:write'),
  ('dev_admin', 'offers:read'),
  ('dev_admin', 'offers:write'),
  ('dev_admin', 'offers:publish'),
  ('dev_admin', 'catalog:read'),
  ('dev_admin', 'catalog:write'),
  ('dev_admin', 'orders:read'),
  ('dev_admin', 'wallet:read'),
  ('dev_admin', 'dashboard:widget:outbox_pending'),
  ('dev_admin', 'dashboard:widget:feature_flags_enabled'),
  ('dev_admin', 'cms:access:manage')
ON CONFLICT DO NOTHING;

-- Seed dev CMS admin: first moderator user if any, else first app_user
DO $$
DECLARE
  admin_id uuid;
BEGIN
  SELECT id INTO admin_id FROM app_user WHERE role = 'moderator' ORDER BY created_at LIMIT 1;
  IF admin_id IS NULL THEN
    SELECT id INTO admin_id FROM app_user ORDER BY created_at LIMIT 1;
  END IF;
  IF admin_id IS NOT NULL THEN
    INSERT INTO cms_user_access (user_id, enabled) VALUES (admin_id, true)
    ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO cms_user_role (user_id, role_id) VALUES (admin_id, 'dev_admin')
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

COMMIT;
