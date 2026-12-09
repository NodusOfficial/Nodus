# NODUS

**NODUS is a business intelligence and supervised sales-operations system.** It combines structured business context, deterministic decision logic, AI-assisted analysis, an auditable execution boundary and human-controlled authority.

This repository contains a founder-controlled preview plus an invitation-only customer workspace implementation. Customer accounts are provisioned only against an active billing entitlement; each account receives a separate workspace. Passwords use PBKDF2-HMAC-SHA-256, session tokens are stored as SHA-256 hashes, and sessions expire after seven days. This remains a controlled preview. The production D1 schema is now applied and tracked, but The initial payment path is PayPal.Me with manual transaction review and 30-day entitlements; it requires NODUS_PAYPAL_ME_URL and migration 0015. Automated PayPal checkout remains optional. Customer flows, security, backup, support and legal controls still require acceptance.

## Runtime architecture

- **Cloudflare Pages advanced-mode Worker:** `_worker.js` is the deployed API router and static asset host.
- **Cloudflare D1:** `LEADS_DB` stores leads, sales operations, tasks, agent runs, approvals, datasets, engine decisions, billing records and entitlements.
- **Workers AI:** optional AI-assisted planning and sales review through the `AI` binding.
- **Scheduled sales agent:** `workers/sales-agent.js` is a separate Cloudflare Worker configured by `wrangler.sales-agent.toml`. Its 15-minute Cron Trigger reviews active paid workspaces, applies deterministic follow-up rules, and creates idempotent internal tasks. It uses optional Workers AI for advisory strategy; external communication remains disabled.
- **Deterministic engine:** `engine/pipeline.js` implements a traced 12-stage pipeline. `engine/permissions.js` enforces autonomy tiers and fail-closed policy. `engine/memory.js` validates typed memory and blocks unsupported factual claims.
- **PayPal adapter:** `engine/paypal.js` performs server-side OAuth, checkout order creation/capture, subscription creation, refund, cancellation and webhook signature verification.
- **Founder console:** `/founder.html` uses the founder token for internal operating functions.
- **Public product and enquiry pages:** `/platform.html`, `/agent.html`, `/architecture.html`, `/trust.html`, `/privacy.html` and `/terms.html`. The founder sales desk remains at `/sales.html` and is not a public marketing page.
- **Customer portal:** `/customer.html` supports invited account activation, login, one-time password reset, workspace updates, customer requests, billing history, self-service subscription cancellation and JSON data export.
- **Customer sales workspace:** `/customer-sales.html` provides a workspace-isolated CRM, opportunity stages, follow-up scheduling, deterministic sales scoring, AI-assisted pipeline analysis and internal task management.
- **Customer operations desk:** `/customers.html` lets the founder issue invitations for active entitlements, manually issue identity-verified password-reset links, suspend/close access, publish customer updates, manage support-request status and perform verified account/workspace deletion.
- **Billing interface:** `/billing.html` displays tier-specific PayPal.Me links and accepts transaction references for manual review. Founder verification grants a 30-day entitlement; customer claims never activate access. The original API checkout and webhook adapter remain available for a later automated-billing phase.

## Implemented capabilities

### Sales operations and agent foundation

- Public inbound enquiry intake and founder-only lead pipeline management.
- D1-backed fixed-window rate limits on public enquiry and PayPal checkout/subscription creation; network identifiers are keyed with the server-side founder secret and SHA-256 hashed; raw IP addresses are not stored.
- Baseline security headers on API responses.
- Persistent founder-entered business memory.
- AI-assisted sales pipeline review and evidence-aware business planning.
- CSV-derived dataset import, deterministic column profiling and optional AI interpretation.
- Internal task management and approval queue.
- Allowlisted internal task actions with audit events.
- Deterministic 12-step engine pipeline: understand, retrieve, gather evidence, apply constraints, propose options, compare, select, decompose, execute, verify, record and update memory.
- L1/L2/L3 permission model. Unknown action types default to L3; L3 actions require an unexpired explicit grant and per-execution approval. Kill switch and daily spend-limit primitives are implemented.
- Engine execution is currently limited to creating internal follow-up tasks. No customer communications, external CRM writes, legal commitments or financial actions are autonomously executed.
- Paid customer workspaces have a separate CRM schema and customer-session-authenticated sales APIs. Each query is scoped to the authenticated workspace ID; customer records are not read from or written to the founder pipeline.
- Customer sales analysis combines deterministic evidence scoring with optional Workers AI strategic review. Agent runs and internal follow-up tasks are persisted per workspace. Repeated runs use idempotency keys to avoid duplicate tasks.
- Customer sales analysis is available on demand in the Pages app and as a scheduled background Worker. The scheduled Worker is a separate deployment and is not active merely because the Pages site is deployed. Email, WhatsApp, calendar and external CRM write integrations are not connected; external communication and commitments remain disabled.
- Execution results are not reported as complete unless the runtime verifies the stored result.

### PayPal

The Worker contains real server-side PayPal endpoints. It does not accept client-supplied prices and does not trust browser success messages.

- `GET /api/billing/config` — report whether server-side one-time and recurring checkout are configured; never exposes credentials.
- `POST /api/billing/paypal/order` — create a fixed-price one-time checkout order using server configuration.
- `POST /api/billing/paypal/capture` — capture the PayPal order and compare provider status, internal order reference, amount, currency and payer email before recording the entitlement.
- `POST /api/billing/paypal/subscription` — create a recurring subscription using a PayPal plan ID.
- `GET /api/billing/paypal/subscription/verify` — retrieve and compare the provider subscription record before reporting active entitlement status.
- `POST /api/billing/paypal/webhook` — verify signatures with PayPal's verification API, deduplicate event IDs and process capture, refund and subscription lifecycle events.
- `POST /api/billing/paypal/refund` — founder-token protected full refund of a completed capture.
- `POST /api/billing/paypal/subscription/cancel` — founder-token protected subscription cancellation.
- D1 records orders, subscriptions, webhook events and entitlements. An entitlement is the prerequisite for invitation and every authenticated customer session. The customer workspace tables are separate from founder sales, tasks and imported datasets; customer APIs scope reads and writes to the authenticated workspace. Customers can review their billing history and cancel their own PayPal subscription; cancellation is verified through PayPal before the local entitlement is revoked.

The PayPal REST application credentials must belong to the eligible adult account that is authorised to receive the business's payments. Complete PayPal identity, business and regional eligibility checks in PayPal itself. Do not use another person's credentials without their authorisation.

## Database migrations

Apply these files in numerical order to the D1 database bound as `LEADS_DB`:

1. `schema/0001_initial.sql`
2. `schema/0003_agent_operations.sql`
3. `schema/0004_sales_management.sql`
4. `schema/0005_general_operations.sql`
5. `schema/0006_lead_business_type.sql`
6. `schema/0007_paypal_billing.sql`
7. `schema/0008_unified_engine.sql`
8. `schema/0009_request_rate_limits.sql`
9. `schema/0010_customer_workspaces.sql`
10. `schema/0011_customer_password_recovery.sql`
11. `schema/0012_customer_account_lifecycle.sql`
12. `schema/0013_customer_sales_agent.sql`
13. `schema/0015_manual_payments.sql`

`docs/future/0014_workspace_sales_operations.sql` is a separate, currently unused schema for the next workspace-sales API iteration. Do not apply it to production until the application is migrated to those `workspace_*` tables; the current customer sales agent uses the `customer_sales_*` tables from migration 0013.

Use the dedicated `wrangler.migrations.toml` configuration so Wrangler reads `schema/` and excludes the reserved future schema. Verify with `npx wrangler d1 migrations list LEADS_DB --remote --config wrangler.migrations.toml`; apply pending active migrations with `npx wrangler d1 migrations apply LEADS_DB --remote --config wrangler.migrations.toml`. The production database has been schema-checked and its active migrations 0001 and 0003–0013 are recorded in `d1_migrations`. Back up production data before future schema changes. Migration 0010 provides customer accounts and workspaces; 0011 provides password recovery; 0012 provides lifecycle audit; 0013 provides the customer CRM and sales-agent tables.

## Cloudflare configuration

Repository settings:

- Pages project name: `nodus-official`
- Pages output directory: `.`
- Advanced-mode Worker: `_worker.js`
- D1 binding: `LEADS_DB`
- Workers AI binding: `AI`
- Compatibility date: `2026-12-05`

Required secrets and variables:

| Name | Type | Purpose |
|---|---|---|
| `NODUS_ADMIN_TOKEN` | Secret | Founder API access |
| `PAYPAL_CLIENT_ID` | Secret/variable | PayPal REST app client ID |
| `PAYPAL_CLIENT_SECRET` | Secret | PayPal REST app secret |
| `PAYPAL_WEBHOOK_ID` | Variable | Webhook ID from PayPal |
| `PAYPAL_ENV` | Variable | `sandbox` or `production`; defaults to sandbox |
| `NODUS_PRICE_USD` | Variable | Optional server-side one-time checkout price, e.g. `99.00` |
| `PAYPAL_PLAN_STARTER_ID` | Variable | Active PayPal monthly plan priced at USD 299.00 |
| `PAYPAL_PLAN_GROWTH_ID` | Variable | Active PayPal monthly plan priced at USD 399.00 |
| `PAYPAL_PLAN_SCALE_ID` | Variable | Active PayPal monthly plan priced at USD 499.00 |
| `NODUS_APP_URL` | Variable | Canonical HTTPS application origin |
| `NODUS_PAYPAL_ME_URL` | Variable | Authorised adult-operated commercial PayPal.Me base URL |

Never commit secrets. Configure the PayPal REST app under the intended eligible adult recipient's PayPal account. In PayPal, register the webhook URL `https://YOUR_DOMAIN/api/billing/paypal/webhook` and subscribe to:

- `PAYMENT.CAPTURE.COMPLETED`
- `PAYMENT.CAPTURE.REFUNDED`
- `PAYMENT.CAPTURE.REVERSED`
- `BILLING.SUBSCRIPTION.ACTIVATED`
- `BILLING.SUBSCRIPTION.SUSPENDED`
- `BILLING.SUBSCRIPTION.CANCELLED`
- `BILLING.SUBSCRIPTION.EXPIRED`

Store the resulting webhook ID in `PAYPAL_WEBHOOK_ID`. Start with sandbox credentials and a sandbox webhook. Use live credentials only after end-to-end verification.

The one-time checkout price is server-controlled by `NODUS_PRICE_USD`. Recurring plans are tier-specific: Starter USD 299/month, Growth USD 399/month and Scale USD 499/month. Each requires a separate active PayPal billing plan ID in the corresponding environment variable. The server retrieves each plan from PayPal and verifies its active state, monthly interval, USD currency and exact regular-cycle amount before creating a subscription. A one-day trial, if offered, must be configured as a trial billing cycle in the PayPal plan itself. The plan IDs cannot be generated by this repository.

## Engine API

All engine and founder operations require `Authorization: Bearer <NODUS_ADMIN_TOKEN>`.

- `GET /api/engine/policy` — read the founder execution policy. With no row, the kill switch defaults to engaged.
- `POST /api/engine/policy` — configure `pause_all`, allowlisted L2 actions, blocked actions and daily limits.
- `POST /api/engine/run` — execute the deterministic analysis pipeline against the current lead pipeline; any internal task creation requires the policy to permit it.
- `GET /api/agent/memory`, `POST /api/agent/memory` — founder memory.
- `POST /api/agent/sales` — AI-assisted sales management review.
- `POST /api/agent/plan` — AI-assisted business plan.
- `GET/POST/PATCH /api/agent/tasks` — internal task management.
- `GET/POST/PATCH /api/agent/actions` — approval requests and approved internal task operations.

The deterministic engine and the Workers AI copilot are separate: model output is advisory, while permissions, execution and verification are enforced by code.

## Engineering and trust documentation

- [Platform architecture](./docs/PLATFORM_ARCHITECTURE.md) — current runtime, data flow, boundaries and readiness model.
- [System foundation](./docs/SYSTEM_FOUNDATION.md) — code ownership, request lifecycle and engineering principles.
- [Security and trust](./docs/SECURITY_AND_TRUST.md) — implemented controls, data handling and production gaps.
- [Agent runtime contract](./docs/AGENT_RUNTIME_CONTRACT.md) — scheduled sales-agent scope and acceptance criteria.
- [Launch gates](./docs/LAUNCH_GATES.md) — release checklist and evidence required for acceptance.

## Operations

See [OPERATIONS-RUNBOOK.md](./OPERATIONS-RUNBOOK.md) for Cloudflare Pages build settings, the exact D1 migration order, first-deployment checks and customer onboarding.

## Verification

Run locally with Node.js 22:

```sh
npm run check
npm test
npm run build
```

GitHub Actions runs syntax/interface checks, unit tests and the production Worker build on pushes and pull requests to `main`.

The PayPal adapter tests use mocked provider responses. They verify request construction and the signature-verification path; they are not a live PayPal sandbox transaction. A real sandbox test still requires credentials and a registered webhook.

## Remaining launch gates

The following are implemented in code but are not yet production-accepted:

1. Verify that `npx wrangler d1 migrations list LEADS_DB --remote --config wrangler.migrations.toml` reports no pending active migrations and that `/api/health` reports the expected schema capabilities.
2. Run end-to-end D1 acceptance tests for invitation, activation, login, logout, password reset, entitlement revocation, workspace suspension, export, deletion and cross-workspace isolation.
3. Configure a verified email-delivery channel. Invitations and password-reset links currently require manual, identity-verified sharing by the operator.
4. Complete live PayPal sandbox transactions, recurring subscription activation, webhook processing, customer cancellation, refunds and reconciliation.
5. Complete customer support ownership, response targets, a documented retention schedule and reviewed customer contracts/privacy terms.
6. Verify backup restoration, monitoring, abuse controls, alerting and disaster-recovery procedures.
7. Complete independent security review and production acceptance testing.
8. Verify the actual Cloudflare Pages deployment, D1 binding, Workers AI binding and production secrets.
9. Validate real buyer demand, deliver paid pilots, measure customer outcomes and record actual revenue.

The founder's internal records remain separate from customer workspaces. Do not invite external customers or upload confidential business datasets until end-to-end isolation and security tests pass.

## CI and manual Cloudflare deployment

The checks workflow runs on pushes and pull requests to `main`. The Cloudflare deployment workflow runs on relevant changes to `main` after source checks and unit tests pass. It requires the `CLOUDFLARE_API_TOKEN` repository Actions secret; if that secret is absent, the workflow fails clearly instead of reporting a successful skipped deployment.

For a Cloudflare Dashboard launch, connect the `NodusOfficial/Nodus` repository to the Pages project, select branch `main`, set the build command to `npm run build` and the output directory to `.`. Configure the `LEADS_DB` D1 binding, the `AI` Workers AI binding and the environment variables/secrets listed above for the production environment. Verify and apply migrations with `wrangler.migrations.toml` before testing the corresponding APIs. Set Node.js 22 for the build environment.

Deploy the scheduled sales agent separately after applying migration 0013 and verifying the D1 binding: `npx wrangler deploy --config wrangler.sales-agent.toml`. Confirm the Cron Trigger exists in Cloudflare and inspect Worker logs. The scheduled Worker is configured to process up to 50 active paid workspaces per invocation; paused workspaces are skipped. Confirm that the separate Worker has actually been deployed and its Cron Trigger is active before relying on scheduled runs. It creates internal tasks only.

If using a manual Wrangler Pages upload instead, run `npm run build` and then `npx wrangler pages deploy . --project-name nodus-official` from the repository root after authenticating Wrangler. Do not deploy until the production D1 migrations and non-PayPal secrets are configured. PayPal checkout remains disabled until the PayPal application, webhook and server-side price configuration are complete.

A successful GitHub commit or CI build is not proof of a live deployment. Verify the deployed commit, `/api/health`, founder access, and payment flows in PayPal sandbox before considering launch.

## Product direction

NODUS remains platform-independent. Shopify and other business systems are optional adapters, not prerequisites or the product boundary. Prioritise integrations only when a paying customer's workflow requires them. The core product is the persistent business context, intelligence, decision, execution, verification and audit system.


## Vercel frontend deployment

NODUS also supports Vercel as a static frontend host while keeping the existing Cloudflare backend intact. Vercel serves the public pages from `dist/` and proxies `/api/*` plus the billing return routes to the existing Cloudflare Pages origin. D1, Workers AI, the advanced-mode Worker and the scheduled sales Worker remain on Cloudflare.

Use `npm run build:vercel` for the Vercel static build. The existing `npm run build` remains the Cloudflare Worker build. See [Vercel deployment](./docs/VERCEL_DEPLOYMENT.md) for project settings and verification steps. The `vercel.json` rewrites assume the Cloudflare origin remains `https://nodus-official.pages.dev`.


## NODUS core interface

The public experience uses a purpose-built visual system: a luminous operating core, restrained ambient colour, pill-shaped actions, editorial product sections, responsive workspace previews and accessible motion. The homepage owns its interactions; secondary public pages share `core.css`. The earlier UI experiment has been retired from the public build. Both Cloudflare and Vercel builds include the current core stylesheet.


## Initial payment mode: PayPal.Me

The first launch uses manual payment verification, not automatic subscriptions. Configure NODUS_PAYPAL_ME_URL with the authorised adult account holder's commercial PayPal.Me base URL. The billing page creates fixed USD links for Starter (299), Growth (399) and Scale (499). Customers submit their business email, tier and transaction reference. The submission remains pending until the founder independently confirms the completed payment in the receiving account. Verification creates a 30-day manual entitlement; duplicate transaction references are rejected. Renewals are manual. Customer claims never activate access. Apply migration 0015 before enabling this flow.

For India-based account holders, PayPal's terms require an individual account holder to be at least 18, and PayPal India supports international receiving payments rather than domestic Indian payments. The receiving account must be genuinely owned and operated by an eligible adult. Never share account credentials or misrepresent account ownership.
