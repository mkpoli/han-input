-- Private /hun (訓讀) drafts synced per signed-in Glyph Atlas account.
-- Each draft payload is canonicalized JSON containing only editable fields and stable identifiers.
CREATE TABLE hun_drafts (
  sub TEXT NOT NULL REFERENCES people (sub) ON DELETE CASCADE,
  id TEXT NOT NULL,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (sub, id)
);
-- Serves per-account listing ordered by most recently updated without a temp B-tree.
CREATE INDEX hun_drafts_sub_updated ON hun_drafts (sub, updated_at DESC, id ASC);
