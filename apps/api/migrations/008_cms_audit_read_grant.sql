-- Grant audit timeline read to CMS roles that can read users.

BEGIN;

INSERT INTO cms_role_permission (role_id, permission) VALUES
  ('reader', 'audit:read'),
  ('support', 'audit:read'),
  ('dev_admin', 'audit:read')
ON CONFLICT DO NOTHING;

COMMIT;
