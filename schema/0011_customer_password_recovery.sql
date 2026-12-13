-- One-time, short-lived customer password reset tokens.
CREATE TABLE IF NOT EXISTS customer_password_resets (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'founder',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_password_resets_account_idx ON customer_password_resets(account_id,expires_at);
