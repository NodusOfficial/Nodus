-- Manual PayPal.Me payment review and time-bounded workspace entitlements.
-- Apply after 0013_customer_sales_agent.sql. Customer claims never grant access.

CREATE TABLE IF NOT EXISTS manual_payment_submissions (
  id TEXT PRIMARY KEY,
  customer_email TEXT NOT NULL,
  tier TEXT NOT NULL CHECK(tier IN ('starter','growth','scale')),
  amount TEXT NOT NULL CHECK(amount IN ('299.00','399.00','499.00')),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK(currency='USD'),
  payment_reference TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK(status IN ('pending','verified','rejected')),
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  rejection_reason TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS manual_payment_status_idx ON manual_payment_submissions(status,submitted_at);
CREATE INDEX IF NOT EXISTS manual_payment_email_idx ON manual_payment_submissions(customer_email,submitted_at);

CREATE TABLE customer_entitlements_new (
  id TEXT PRIMARY KEY,
  customer_email TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK(source_type IN ('order','subscription','manual')),
  source_id TEXT NOT NULL,
  entitlement TEXT NOT NULL DEFAULT 'nodus_workspace',
  status TEXT NOT NULL CHECK(status IN ('active','suspended','revoked')),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(source_type,source_id,entitlement)
);
INSERT INTO customer_entitlements_new
  (id,customer_email,source_type,source_id,entitlement,status,starts_at,ends_at,created_at)
SELECT id,customer_email,source_type,source_id,entitlement,status,starts_at,ends_at,created_at
FROM customer_entitlements;
DROP TABLE customer_entitlements;
ALTER TABLE customer_entitlements_new RENAME TO customer_entitlements;
CREATE INDEX IF NOT EXISTS customer_entitlements_email_idx ON customer_entitlements(customer_email,status);
