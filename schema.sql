-- One generic table. Each row is a JSON document in a named collection
-- (sessions, tests, notes, config), so new kinds of data need no migration.
CREATE TABLE IF NOT EXISTS docs (
  collection TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL,          -- JSON object
  ts         INTEGER NOT NULL,       -- ms since epoch, used for ordering
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS docs_by_ts ON docs (collection, ts DESC);
