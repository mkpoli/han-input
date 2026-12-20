-- Opaque wiki actors tied to a Glyph Atlas account. Existing revisions keep their anonymous actor
-- hash; the browser holding that old cookie claims it when signed in. New signed-in revisions use
-- an actor derived from the account.
CREATE TABLE actor_accounts (
  actor TEXT PRIMARY KEY,
  sub TEXT NOT NULL REFERENCES people (sub) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE INDEX actor_accounts_sub ON actor_accounts (sub);
