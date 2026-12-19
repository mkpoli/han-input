-- People who signed in through Glyph Atlas, by the provider's subject id, and their sessions here.
-- A session is kept as the SHA-256 of its cookie, so the table never holds a usable token.
CREATE TABLE people (
  sub TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  sub TEXT NOT NULL REFERENCES people (sub) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expires_at ON sessions (expires_at);
