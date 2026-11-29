BEGIN;
CREATE TABLE IF NOT EXISTS slot_sessions (
  id uuid PRIMARY KEY,
  data jsonb,
  revision bigint NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
CREATE INDEX IF NOT EXISTS slot_sessions_expiry ON slot_sessions(expires_at);
CREATE TABLE IF NOT EXISTS slot_rate_limits (
  key text NOT NULL,
  bucket bigint NOT NULL,
  count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (key, bucket)
);
COMMIT;
