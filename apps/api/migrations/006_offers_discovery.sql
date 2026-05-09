BEGIN;

CREATE TABLE IF NOT EXISTS offer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  venue_id uuid NOT NULL REFERENCES venue(id) ON DELETE CASCADE,

  title text NOT NULL CHECK (length(trim(title)) > 0),

  status text NOT NULL CHECK (status IN ('draft','published','archived')),

  data_scope text NOT NULL DEFAULT 'real' CHECK (data_scope IN ('real','qa','dev')),

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS offer_venue_id_idx ON offer(venue_id);
CREATE INDEX IF NOT EXISTS offer_venue_status_created_at_idx ON offer(venue_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS offer_data_scope_idx ON offer(data_scope);

COMMENT ON TABLE offer IS 'Venue-published offers for discovery lists; scoped by data_scope like venue rows.';
COMMENT ON COLUMN offer.data_scope IS 'Must match JWT sol_ds visibility; keep aligned with venue when creating rows.';

COMMIT;
