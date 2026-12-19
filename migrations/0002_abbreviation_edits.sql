-- Edits to the 略字 page (`app/lib/abbreviation-edits.js`). An edit is withdrawn, never deleted, so
-- the page's history stays readable. `record` is an RCC code, or '' for a correspondence that holds
-- wherever its parts occur.
CREATE TABLE abbreviation_edits (
  id INTEGER PRIMARY KEY,
  action TEXT NOT NULL CHECK (action IN ('add', 'remove', 'exclude')),
  abbr TEXT NOT NULL DEFAULT '',
  full TEXT NOT NULL DEFAULT '',
  record TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  sub TEXT NOT NULL REFERENCES people (sub),
  created_at INTEGER NOT NULL,
  withdrawn_at INTEGER
);
-- One standing edit for each statement; the page reads the standing ones.
CREATE UNIQUE INDEX abbreviation_edits_standing ON abbreviation_edits (action, abbr, full, record) WHERE withdrawn_at IS NULL;
