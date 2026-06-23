-- Dev/support: mint app JWTs from CMS for Expo testing (not for production abuse).

BEGIN;

INSERT INTO cms_role_permission (role_id, permission) VALUES
  ('support', 'jwt:mint'),
  ('dev_admin', 'jwt:mint')
ON CONFLICT DO NOTHING;

COMMIT;
