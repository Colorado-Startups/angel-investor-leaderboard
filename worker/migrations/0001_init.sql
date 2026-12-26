-- Reference template schema for forks; coloradostartups.org hosts the live D1 database.
CREATE TABLE IF NOT EXISTS angel_nominations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  edition_id TEXT,
  payload TEXT NOT NULL,
  financials_deleted_at TEXT
);
