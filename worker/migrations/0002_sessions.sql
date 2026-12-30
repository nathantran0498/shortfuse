CREATE TABLE IF NOT EXISTS active_sessions (
  uid TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS active_sessions_expiry ON active_sessions(expires_at);
CREATE INDEX IF NOT EXISTS run_expiry ON players(json_extract(snapshot,'$.run.expiresAt'))
  WHERE json_extract(snapshot,'$.run.expiresAt') IS NOT NULL;
