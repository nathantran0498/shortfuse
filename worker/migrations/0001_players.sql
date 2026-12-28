CREATE TABLE IF NOT EXISTS players (
  uid TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  last_batch TEXT,
  updated_at INTEGER NOT NULL
);
