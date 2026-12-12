-- Structured Business Memory for each customer workspace.
CREATE TABLE IF NOT EXISTS customer_business_profiles (
  workspace_id TEXT PRIMARY KEY REFERENCES customer_workspaces(id) ON DELETE CASCADE,
  company TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  revenue_model TEXT NOT NULL DEFAULT '',
  products_services TEXT NOT NULL DEFAULT '',
  target_customers TEXT NOT NULL DEFAULT '',
  lead_sources TEXT NOT NULL DEFAULT '',
  sales_process TEXT NOT NULL DEFAULT '',
  average_deal_value TEXT NOT NULL DEFAULT '',
  monthly_lead_volume TEXT NOT NULL DEFAULT '',
  monthly_revenue_range TEXT NOT NULL DEFAULT '',
  pain_points TEXT NOT NULL DEFAULT '',
  profile_status TEXT NOT NULL DEFAULT 'incomplete' CHECK(profile_status IN ('incomplete','complete')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS customer_business_profiles_industry_idx ON customer_business_profiles(industry);
