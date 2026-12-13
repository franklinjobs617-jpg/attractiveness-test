-- For a dedicated preview binding only. No image, user, prompt or result column.
CREATE TABLE IF NOT EXISTS photo_invites (
  token_hash TEXT PRIMARY KEY CHECK(length(token_hash)=64),
  expires INTEGER NOT NULL,
  reserved INTEGER,
  ticket_hash TEXT UNIQUE,
  used INTEGER
);
CREATE INDEX IF NOT EXISTS photo_invites_reserved ON photo_invites(reserved);
