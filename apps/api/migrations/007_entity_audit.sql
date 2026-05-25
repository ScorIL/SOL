-- 007_entity_audit.sql
-- Append-only entity audit timeline with initiator and trace correlation.

BEGIN;

CREATE TABLE IF NOT EXISTS entity_audit_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),

  trace_id text NOT NULL,

  action text NOT NULL,
  summary text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,

  actor_user_id uuid REFERENCES app_user(id) ON DELETE SET NULL,
  actor_role text,
  origin text NOT NULL CHECK (origin IN ('client_app', 'venue_app', 'cms', 'internal', 'unknown', 'system')),
  caller_id text
);

CREATE INDEX IF NOT EXISTS entity_audit_event_trace_id_idx ON entity_audit_event(trace_id);
CREATE INDEX IF NOT EXISTS entity_audit_event_occurred_at_idx ON entity_audit_event(occurred_at DESC);
CREATE INDEX IF NOT EXISTS entity_audit_event_action_idx ON entity_audit_event(action);

CREATE TABLE IF NOT EXISTS entity_audit_link (
  event_id uuid NOT NULL REFERENCES entity_audit_event(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  link_role text NOT NULL,

  PRIMARY KEY (event_id, entity_type, entity_id, link_role)
);

CREATE INDEX IF NOT EXISTS entity_audit_link_entity_idx
  ON entity_audit_link(entity_type, entity_id, event_id);

COMMENT ON TABLE entity_audit_event IS 'Domain-level activity log; one row per meaningful action.';
COMMENT ON COLUMN entity_audit_event.trace_id IS 'Correlates with API logs (traceId); search logs by this value.';
COMMENT ON TABLE entity_audit_link IS 'Graph edges for entity-centric timelines in CMS.';

COMMIT;
