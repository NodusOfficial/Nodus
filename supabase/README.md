# NODUS Supabase deployment

This additive migration extends the existing NODUS Supabase foundation. It expects the existing organization, membership, client, project, task, opportunity, event, recommendation, evidence, feed, orchestration and agent tables, plus `private.is_org_member(uuid)`.

## Database

Apply `migrations/20261214000000_nodus_continuous_intelligence.sql` after the existing foundation migrations. It installs:

- Append-only recommendation feedback with accepted, rejected, ignored and completed outcomes.
- Feedback-weighted future prioritization.
- Versioned business-memory snapshots, including operational events.
- Deterministic opportunity and risk analysis.
- Fresh SQL verification before recommendation publication.
- Five specialist execution receipts.
- A database-native 15-minute scheduler that respects each workspace's configured analysis interval.

## Supabase Auth

The web app uses Supabase Auth magic links. Configure the Auth URL allow-list to include:

- `https://nodus-official.pages.dev/feed`
- `https://nodus-official.pages.dev/access`

Use a production SMTP provider before inviting paying customers; default test email limits are not a production mail service.

## PayPal subscriptions

Deploy `functions/nodus-billing/index.ts` with `verify_jwt = false`. The function validates user sessions itself and verifies PayPal webhook signatures before changing entitlements.

Set these Edge Function secrets in Supabase:

- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `PAYPAL_PLAN_STARTER_ID` — PayPal plan configured at USD 99/month
- `PAYPAL_PLAN_GROWTH_ID` — PayPal plan configured at USD 299/month
- `PAYPAL_WEBHOOK_ID`
- `PAYPAL_MODE` — `sandbox` or `live`
- `NODUS_APP_URL` — `https://nodus-official.pages.dev`

Configure the PayPal webhook URL as:

`https://hyglhbnkzzeizvovtrcd.supabase.co/functions/v1/nodus-billing/webhook`

Subscribe it to `BILLING.SUBSCRIPTION.ACTIVATED`, `BILLING.SUBSCRIPTION.CANCELLED`, `BILLING.SUBSCRIPTION.SUSPENDED`, `BILLING.SUBSCRIPTION.EXPIRED`, and `PAYMENT.SALE.COMPLETED`.

A legally authorized adult/account owner must configure and control the PayPal business account, credentials, and customer billing agreement. Never commit payment credentials or secret API keys.

## Cloudflare Pages

The advanced-mode worker serves static assets from `_worker.js`. `npm run build` embeds the workspace, access, billing-return and public product pages and adds their route mappings. The browser receives only the Supabase publishable key; all database access remains subject to PostgreSQL RLS.

## Public demonstration workspace

The `get_nodus_demo_payload()` Postgres RPC is read-only and exposes only the fixed synthetic organization with slug `nodus-public-demo`. It accepts no organization ID and returns no customer workspace data. The public `/demo` page fetches its current PostgreSQL records, evidence and verified recommendations. The optional `nodus-demo` Edge Function is a thin public-key-only wrapper around the same RPC.


## 2026-12-18 operational asset refresh correction

Migration `20261218140941_fix_operational_asset_refresh_ordering` corrects the operational-asset refresh function. The client and opportunity subqueries now include the timestamp used by their ordering clauses. The migration was applied to the connected Supabase project, then the existing synthetic demonstration cycle was refreshed to generate the five operational asset types.

This does not create customer memberships, commitments, or verified business outcomes. The demonstration workspace remains synthetic.
