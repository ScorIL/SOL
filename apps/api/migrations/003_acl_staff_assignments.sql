-- 003_acl_staff_assignments.sql
-- MVP authorization tables for venue staff membership and time-bounded access.

BEGIN;

CREATE TABLE IF NOT EXISTS venue_staff_assignment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  venue_id uuid NOT NULL REFERENCES venue(id) ON DELETE CASCADE,

  -- staff role within the venue
  role text NOT NULL CHECK (role IN ('waiter', 'admin')),

  -- time-bounded access (e.g. shift)
  active_from timestamptz NOT NULL DEFAULT now(),
  active_to timestamptz,

  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS venue_staff_assignment_user_id_idx ON venue_staff_assignment(user_id);
CREATE INDEX IF NOT EXISTS venue_staff_assignment_venue_id_idx ON venue_staff_assignment(venue_id);
CREATE INDEX IF NOT EXISTS venue_staff_assignment_active_idx
  ON venue_staff_assignment(venue_id, user_id, active_from, active_to);

COMMIT;

