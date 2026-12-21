-- Clinician review accounts and ratings (D1 database govmed-reviews, binding DB). See cloudflare/review.js.
CREATE TABLE reviewers (
  id INTEGER PRIMARY KEY,
  reviewer_id TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- self-declared name; not verified
  role TEXT NOT NULL,
  pw_salt TEXT NOT NULL,                              -- 16 random bytes, base64
  pw_hash TEXT NOT NULL,                              -- PBKDF2-SHA256, 32 bytes, base64
  pw_iter INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,                        -- SHA-256 of the cookie token; the token itself is never stored
  reviewer INTEGER NOT NULL REFERENCES reviewers(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_reviewer ON sessions(reviewer);
CREATE TABLE ratings (
  reviewer INTEGER NOT NULL REFERENCES reviewers(id) ON DELETE CASCADE,
  run_id INTEGER NOT NULL,
  case_id TEXT NOT NULL,
  diagnosis_verdict TEXT NOT NULL CHECK (diagnosis_verdict IN ('correct', 'acceptable', 'incorrect', 'unsure')),
  quality_rating INTEGER NOT NULL CHECK (quality_rating BETWEEN 1 AND 5),
  alert_ratings TEXT NOT NULL DEFAULT '[]',
  missed_hazards TEXT NOT NULL DEFAULT '',
  comments TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (reviewer, run_id)
);
CREATE TABLE attempts (key TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX attempts_key ON attempts(key, at);
