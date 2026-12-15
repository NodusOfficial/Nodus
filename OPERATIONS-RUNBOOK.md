# NODUS launch and operations runbook

**Production target:** Cloudflare Pages, Workers, D1 and Workers AI  
**Public origin:** https://nodus-official.pages.dev  
**Commercial model:** Directly agreed, founder-operated engagement; no public checkout or automated subscription collection.

This runbook reflects the current invitation-based customer access flow. Do not use older shared-code or PayPal.Me instructions unless that payment/access design is explicitly reintroduced and separately tested.

## 1. Current production state

The Pages project and D1 database are connected. On 15 December 2026, the founder token was configured in the Cloudflare Pages Production environment and the production deployment was retried successfully. The live health endpoint now reports `founderTokenConfigured: true`.

The live database has no customer accounts, workspaces, entitlements, payment submissions, customer opportunity records or customer agent runs. No customer delivery or revenue is established. On 14 December 2026, the existing `customer_sales_outcomes` table and both indexes were verified against migration 0018, its idempotent DDL was applied, and `0018_customer_revenue_outcomes.sql` was recorded in `d1_migrations`. A D1 Time Travel bookmark was captured before reconciliation. The latest Pages production deployment (commit `d7e5904a3cca24e0dc2d3c7c47f05ea845c90802`) completed successfully. The customer sales workspace now exposes commercial outcome capture and history; the API records outcomes as operator-reported feedback with idempotent conflict checks. The live `/api/health` endpoint now reports `controlled-preview`; founder-controlled sales operations and supervised internal execution are configured. The successful deployment is `00cc4d29-d4bb-4c1e-9691-d7b3dddce8e6` on commit `0631c5f5efcb8d62e0e6de40312d30e57f24bc08`. Production still has zero customer accounts, workspaces, entitlements, agent jobs, leads, activities and tasks. No customer delivery or revenue is established.

## Required founder configuration before customer onboarding

The current production health response is intentionally `not-configured` because `NODUS_ADMIN_TOKEN` is empty. This is the remaining account-owner configuration step; do not send the token through chat or commit it.

1. Open Cloudflare Dashboard → Workers & Pages → `nodus-official` → Settings → Variables and Secrets.
2. Add `NODUS_ADMIN_TOKEN` as a **Production secret**. Use a long, randomly generated value and keep it in the owner's password manager.
3. Redeploy the Pages project so the production Worker receives the secret.
4. Recheck `/api/health`. Confirm `founderTokenConfigured` is `true` and review every capability before using founder operations.
5. Keep the legacy `NODUS_ACCESS_CODE` unset unless the activation model is deliberately changed. The current customer flow uses a one-time, email-bound invitation, not a shared activation code.

The separate `CLOUDFLARE_API_TOKEN` GitHub Actions secret enables automatic deployment of future scheduled-Worker changes. The scheduled Worker is already deployed; this secret is an automation requirement, not a prerequisite for its current Cron Trigger.

Check the current state before any customer onboarding:

- `https://nodus-official.pages.dev/api/health`
- `https://nodus-official.pages.dev/`
- `https://nodus-official.pages.dev/customer.html`
- `https://nodus-official.pages.dev/customers.html` (founder-only API access)
- `https://nodus-official.pages.dev/customer-sales.html` (authenticated customer workspace)

A health response is a configuration signal, not proof of a security audit or customer acceptance.

## 2. Cloudflare Pages

- Repository: `NodusOfficial/Nodus`
- Production branch: `main`
- Build command: `npm run build`
- Output directory: `.`
- Advanced-mode Worker: `_worker.js`
- D1 binding: `LEADS_DB`
- Workers AI binding: `AI`

The build embeds the public and customer assets into the advanced-mode Worker. Deploy through the connected Pages project after CI passes. Do not use Vercel for commercial deployment.

## 3. Production secrets

Set the following in Cloudflare Pages → Settings → Variables and Secrets → Production:

| Name | Type | Required | Purpose |
|---|---|---:|---|
| `NODUS_ADMIN_TOKEN` | Secret | Yes | Founder operations, entitlement grants, customer administration and protected planning APIs |


Generate a high-entropy founder token and store it in a password manager. Do not place it in GitHub, HTML, JavaScript, source control, a URL, browser local storage or a customer message. Do not send the token in chat. The operator enters it only in the founder/customer-operations interface over HTTPS.

The current customer activation flow does not require a shared activation code. The founder grants an entitlement and creates a unique, single-use invitation tied to the approved business email. Keep the legacy access-code secret unset unless that older route is deliberately restored after review.

After setting the founder token, trigger a production deployment or redeploy so the runtime receives the secret. Then confirm that `/api/health` reports `founderTokenConfigured: true`, `salesOperations: true`, `agentPlanning: true` and `directCustomerEngagement: true`. If it does not, stop and inspect the Pages production environment.

## 4. D1 database and migrations

Database binding: `LEADS_DB`  
Database name: `nodus-official`

The production database currently records these migrations:

1. `0001_initial.sql`
2. `0003_agent_operations.sql`
3. `0004_sales_management.sql`
4. `0005_general_operations.sql`
5. `0006_lead_business_type.sql`
6. `0007_paypal_billing.sql` (historical compatibility)
7. `0008_unified_engine.sql`
8. `0009_request_rate_limits.sql`
9. `0010_customer_workspaces.sql`
10. `0011_customer_password_recovery.sql`
11. `0012_customer_account_lifecycle.sql`
12. `0013_customer_sales_agent.sql`
13. `0015_manual_payments.sql`
14. `0016_prospect_intelligence.sql`
15. `0017_customer_business_memory.sql`
16. `0018_customer_revenue_outcomes.sql`

Migration 0014 under `docs/future/` is reserved and is not part of the active production migration set. Do not apply it without migrating the application to its matching schema.

Before any future migration:
1. Export a D1 backup and verify that it completed.
2. Inspect the migration SQL and its rollback implications.
3. Confirm the migration list against production.
4. Apply only the pending active migrations.
5. Re-run unit, health and acceptance tests.

Use `wrangler.migrations.toml` for migration operations so the reserved future schema is excluded. Never apply migrations from an unreviewed branch.

## 5. Customer onboarding and access

Current flow:

1. An authorised operator agrees the scope, terms, data-handling method and commercial arrangement with the business.
2. The operator independently confirms payment outside the NODUS website according to the agreed arrangement.
3. In `/customers.html`, the operator grants a time-bounded entitlement to the exact customer business email.
4. The server creates a unique, single-use invitation linked to that entitlement and email. The invitation expires after 72 hours.
5. The operator shares the invitation link privately with the verified customer.
6. The customer opens `/customer.html`, accepts the invitation, enters their name/company and creates a password of at least 12 characters.
7. The customer signs in and uses the workspace at `/customer-sales.html`.

The website does not collect or verify payment. The invitation is an access mechanism, not evidence of payment. Never grant access from an unverified payment claim or a transaction reference alone.

The customer operations console can list workspaces, suspend or close access, issue identity-checked password-reset links, publish delivery updates, review requests and perform account deletion. Verify the identity through an established channel before issuing a reset link. Share invitation and reset links only with the approved customer.

## 6. Scheduled sales agent

The scheduled agent is a separate Worker:

- Source: `workers/sales-agent.js` plus the integrated `engine/central-intelligence.js` specialist pipeline
- Config: `wrangler.sales-agent.toml`
- Worker name: `nodus-sales-agent`
- Cron: every 15 minutes
- Bindings: `LEADS_DB`, optional `AI`

Pages deployment does not deploy this Worker. Automated deployment is handled by `.github/workflows/deploy-sales-agent.yml` and requires the `CLOUDFLARE_API_TOKEN` GitHub Actions secret. The workflow fails closed when that secret is absent. Never place the token in source code, commit history or chat.

**Deployment record (14 December 2026):** A source-parity audit found that the initial direct deployment did not include the latest Central Intelligence integration in `engine/customer-sales.js`. The Worker was then uploaded again with the current ten-module dependency set from repository `main`, including `engine/central-intelligence.js`. Cloudflare returned deployment ID `dbb1cef88f1643e49370486da41cc811`, version tag `995c725817384476bdd230c98ffda5c7`. Post-upload inspection confirmed the `workers/sales-agent.js` entry point, `LEADS_DB` D1 binding, `AI` binding and retained `*/15 * * * *` Cron Trigger. This direct deployment avoids the missing GitHub Actions secret for this revision only; configure the secret to restore automated future deployments.

A successful upload is not proof of a successful scheduled analysis. Before relying on the agent, confirm at least one successful invocation and a persisted run report against a synthetic entitled workspace, including task read-after-write verification. The production Worker is a separate deployment and can become stale if its deployment workflow is not run successfully.

The current agent reviews tenant-scoped sales records, counts only explicit customer-interaction event types for recency, flags overdue follow-ups and missing next steps, uses AI only for bounded advisory interpretation and creates idempotent internal tasks for the authorised workspace operator. It does not predict buyer intent, generate or send customer-facing messages, assign work to employees, send email or calls, write to third-party CRMs or calendars, negotiate, change prices or make commercial commitments. Verify task writes before reporting them as complete.

## 7. Required production acceptance tests

Do not onboard a customer until an authorised operator has verified:

- Founder token authentication and denial of unauthorised requests.
- Invitation creation, expiry, single-use redemption and email binding.
- Duplicate-account and expired-entitlement behaviour.
- Login, logout, password reset and session revocation.
- Workspace suspension and closure.
- Customer export and account deletion behaviour.
- Adversarial two-workspace isolation for every customer read and write.
- CSV validation, malformed input and supported row limits.
- Agent evidence links, deterministic scoring, idempotency and read-after-write verification.
- Scheduled Worker invocation and persisted run report.
- Backup restoration, monitoring, support ownership and incident response.
- Privacy notice, customer terms, data-processing arrangements and retention policy review.

A passing local unit test is not a substitute for deployed acceptance testing or independent security review.

## 8. CI and production monitoring

- `.github/workflows/checks.yml` runs syntax/interface checks, unit tests and the production Worker build.
- `.github/workflows/production-monitor.yml` checks public routes and expected controlled-preview health capabilities.
- A green CI run proves only that the automated checks passed for that commit.
- A green production monitor proves only that its configured HTTP and health assertions passed.
- Neither proves customer isolation, legal compliance, payment, revenue or customer outcomes.

After every release, verify the current GitHub Actions run and the Cloudflare Pages deployment associated with the same commit SHA. Then inspect the live site and health endpoint.

## 9. Commercial delivery boundary

Until production acceptance and legal review are complete, keep NODUS founder-operated and limit any pilot to explicitly scoped, non-sensitive or appropriately redacted data. Use written scope, baseline, deliverables, exclusions, acceptance criteria, support ownership and renewal terms. Commercial contracts and payment arrangements must be handled by an authorised adult/operator.

The public website has no fixed public prices or self-service checkout. Do not claim automated PayPal subscriptions, automatic payment verification or active recurring billing. Do not claim production readiness, independent security certification, guaranteed revenue uplift or fully autonomous operations.

## 10. Incident and stop rules

Pause onboarding if founder authentication fails, a workspace boundary is uncertain, an invitation can be replayed, a backup cannot be restored, or a production deployment differs from the reviewed commit. Preserve relevant logs without copying credentials or unnecessary customer data. Record the incident, owner, impact, containment and verified recovery before resuming.

**Release rule:** a release is accepted only when the reviewed commit passes CI, the matching Pages deployment succeeds, the live health state matches the intended configuration and the required deployed acceptance tests pass.
