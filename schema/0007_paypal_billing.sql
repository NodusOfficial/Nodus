-- PayPal checkout and recurring billing ledger. Apply after 0006.
CREATE TABLE IF NOT EXISTS billing_orders (
  id TEXT PRIMARY KEY,
  paypal_order_id TEXT NOT NULL UNIQUE,
  customer_email TEXT NOT NULL,
  amount TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK(status IN ('created','approved','completed','failed','refunded','cancelled')),
  environment TEXT NOT NULL CHECK(environment IN ('sandbox','live')),
  payer_id TEXT NOT NULL DEFAULT '',
  capture_id TEXT NOT NULL DEFAULT '',
  raw_capture_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS billing_orders_email_idx ON billing_orders(customer_email, created_at);
CREATE INDEX IF NOT EXISTS billing_orders_status_idx ON billing_orders(status, updated_at);

CREATE TABLE IF NOT EXISTS billing_subscriptions (
  id TEXT PRIMARY KEY,
  paypal_subscription_id TEXT NOT NULL UNIQUE,
  customer_email TEXT NOT NULL DEFAULT '',
  plan_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('created','approval_pending','active','suspended','cancelled','expired')),
  environment TEXT NOT NULL CHECK(environment IN ('sandbox','live')),
  raw_event_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS billing_subscriptions_email_idx ON billing_subscriptions(customer_email, updated_at);

CREATE TABLE IF NOT EXISTS customer_entitlements (
  id TEXT PRIMARY KEY,
  customer_email TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK(source_type IN ('order','subscription')),
  source_id TEXT NOT NULL,
  entitlement TEXT NOT NULL DEFAULT 'nodus_workspace',
  status TEXT NOT NULL CHECK(status IN ('active','suspended','revoked')),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(source_type, source_id, entitlement)
);
CREATE INDEX IF NOT EXISTS customer_entitlements_email_idx ON customer_entitlements(customer_email, status);

CREATE TABLE IF NOT EXISTS paypal_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  verified_at TEXT NOT NULL,
  processed_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);
