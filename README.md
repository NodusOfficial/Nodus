# NODUS

**NODUS is Business Intelligence, Execution and Assurance Infrastructure.** It maintains a verified picture of business reality—commitments, customers, opportunities, projects, risks, evidence and outcomes—then prioritises and coordinates authorised work. Its intelligence combines native deterministic analysis, evidence-linked memory and permission-controlled execution. **Aurelis is the integrated governance and assurance control plane:** organisation-scoped policies, autonomy tiers, action assessment, evidence references and audit events. Together they form one operating loop: observe, understand, decide, govern, execute, verify and learn. In this release, Aurelis can create an internal task only after explicit owner/admin approval; L2/L3 and external actions remain non-executable. Evidence references are not independently authenticated. See [the Aurelis control-plane specification](./docs/AURELIS_CONTROL_PLANE.md) and [the system overview](https://nodus-official.pages.dev/system.html).


## Current public product model — December 2026

NODUS is open to use before it is sold as a continuous operating service.

- The public entry point is `/work`. It requires no account, sign-in, client invitation or payment.
- Public micro-work supports bounded analysis, summarisation, comparison, action planning, extraction and classification.
- Each public task runs through NODUS's native deterministic evidence engine, is processed independently, and is not persisted as a user workspace or business memory. Inputs are limited to 8,000 characters.
- Public task usage is rate-limited using hashed network identifiers and a global service budget. Raw prompt text is not stored by the public micro-work handler.
- `/access`, `/workspace`, legacy workspace destinations and legacy customer portal entry routes resolve to the public workbench. The old authenticated workspace and customer-management source files remain in the repository as internal/legacy implementation; they are not the public product entry.
- Commercial engagement is reserved for continuity: persistent authorised business context, recurring observation, integrations, operating cadence, accountable execution and verified outcomes. These capabilities must be implemented and accepted before they are offered as a paid service.
- The public micro-work endpoint is not a claim of continuous autonomous business monitoring, persistent memory, external system access or autonomous external action.

This release is intentionally useful but bounded. The public workbench is a real native analysis path, not a synthetic-data demonstration. The separate synthetic operating-cycle page remains labelled as a synthetic demonstration and must never be presented as a live customer result.

## Native intelligence boundary

The deployed operating runtime has no mandatory external model provider or model-inference binding. `engine/native-intelligence.js` supplies bounded extractive analysis, signal detection, classification, planning scaffolds and pipeline exception ranking. It is deterministic and source-limited; it is not a trained foundation model, does not learn its weights online, and does not independently verify source events. External model inference is not required for the core product path.

## Runtime architecture

- **Cloudflare Pages advanced-mode Worker:** `_worker.js` is the deployed API router and static asset host.
- **Cloudflare D1:** `LEADS_DB` stores leads, sales operations, tasks, agent runs, approvals, datasets, engine decisions and customer entitlements.
- **Native intelligence:** deterministic evidence extraction, operational review, Bayesian outcome calibration and portfolio ranking; no external model binding is required.
- **Scheduled sales agent:** `workers/sales-agent.js` is a separate Cloudflare Worker configured by `wrangler.sales-agent.toml`. Its 15-minute Cron Trigger reviews active paid workspaces, applies deterministic follow-up rules, and creates idempotent internal tasks. It uses native deterministic decision intelligence for advisory strategy; external communication remains disabled.
- **Business Digital Twin:** `engine/business-twin.js` builds a tenant-scoped company/opportunity/activity graph, currency-safe pipeline measures and data-quality diagnostics. It is integrated into both on-demand and scheduled customer sales reviews; see [Business Twin runtime](./docs/BUSINESS_TWIN.md).
- **Deterministic engine:** `engine/pipeline.js` implements a traced 12-stage pipeline. `engine/permissions.js` enforces autonomy tiers and fail-closed policy. `engine/memory.js` validates typed memory and blocks unsupported factual claims.
- **Founder console:** `/founder.html` uses the founder token for internal operating functions.
- **Public product and enquiry pages:** `/platform.html`, `/agent.html`, `/architecture.html`, `/trust.html`, `/privacy.html` and `/terms.html`. `/agent.html#live-specialist-demo` runs four native deterministic workstreams against clearly labelled synthetic data, with per-network and global daily usage limits. The founder sales desk remains at `/sales.html` and is not a public marketing page.
- **Customer portal:** `/customer.html` supports one-time invitation activation, login, password reset, workspace updates, customer requests and JSON data export.
- **Customer sales workspace:** `/customer-sales.html` provides a workspace-isolated pipeline-integrity workspace with lead and opportunity records, customer-entered activity tracking, deterministic operational prioritisation, evidence-backed recommendations, bounded AI analysis, internal task management, a four-specialist orchestration workbench with durable source-linked deliverables, and a tenant-scoped outcome ledger. Outcomes are operator-recorded feedback; they are not independently verified revenue or proof that NODUS caused a result. The current release supports one authorised operator; employee accounts, individual task assignment and notifications are not implemented.
- **Desktop application:** `/desktop-download.html` links to platform build artifacts. `desktop/src-tauri/` is a Rust/Tauri 2 shell for the hosted customer workspace; it requires internet, restricts navigation to the official Pages origin and does not claim offline data storage. `.github/workflows/desktop-release.yml` builds Windows, macOS and Linux installers; first builds are unsigned and must be tested before distribution.
- **Customer operations desk:** `/customers.html` lets the founder grant time-bounded customer entitlements after confirming the commercial arrangement, manage client workspaces, manually issue identity-verified password-reset links, suspend/close access, publish customer updates, manage support-request status and perform verified account/workspace deletion.
- **Commercial access:** `/billing.html` explains direct client engagement. NODUS publishes no fixed prices, public checkout or payment form. Prospects contact NODUS to agree scope and commercial terms privately. After the arrangement is confirmed, the founder uses `/customers.html` to grant a time-bounded entitlement to the customer's business email and create a unique, single-use invitation. The customer activates through the private invitation link at `/customer.html`; no shared activation code is required. Payment is arranged and confirmed outside the website.

## Implemented capabilities

### Sales operations and agent foundation

- Public inbound enquiry intake and founder-only lead pipeline management.
- D1-backed fixed-window rate limits on public enquiry and customer activation attempts; network identifiers are keyed with the server-side founder secret and SHA-256 hashed; raw IP addresses are not stored.
- Baseline security headers on API responses.
- Persistent founder-entered business memory.
- Native sales pipeline review and evidence-aware business planning.\n- Four task-specific native workstreams coordinated by `engine/specialist-agents.js`; each workstream has a bounded role, structured output contract and source-reference validation.\n- Durable tenant-scoped orchestration jobs, per-agent execution traces and business assets in migration `0020_specialist_agent_runtime.sql`.\n- Operator review and acceptance/rejection of generated drafts and reports; no external sending or CRM mutation.
- CSV-derived dataset import, deterministic column profiling and optional AI interpretation.
- Internal task management and approval queue.
- Allowlisted internal task actions with audit events.
- Deterministic 12-step engine pipeline: understand, retrieve, gather evidence, apply constraints, propose options, compare, select, decompose, execute, verify, record and update memory.
- L1/L2/L3 permission model. Unknown action types default to L3; L3 actions require an unexpired explicit grant and per-execution approval. Kill switch and daily spend-limit primitives are implemented.
- Engine execution is currently limited to creating internal follow-up tasks. No customer communications, external CRM writes, legal commitments or financial actions are autonomously executed.
- Paid customer workspaces have a separate CRM schema and customer-session-authenticated sales APIs. Each query is scoped to the authenticated workspace ID; customer records are not read from or written to the founder pipeline.
- Customer sales analysis combines the Business Digital Twin, deterministic evidence scoring and native deterministic decision review. Agent runs and internal follow-up tasks are persisted per workspace. Repeated runs use idempotency keys to avoid duplicate tasks.
- Customer sales analysis is available on demand in the Pages app and as a scheduled background Worker. The scheduled Worker is a separate deployment and is not active merely because the Pages site is deployed. Email, WhatsApp, calendar and external CRM write integrations are not connected; external communication and commitments remain disabled.
- Execution results are not reported as complete unless the runtime verifies the stored result.

### Commercial access

Commercial terms and payment are agreed directly with each customer by an authorised operator. The website has no fixed public prices, checkout or payment submission and does not collect or verify payment. After the arrangement is independently confirmed, the operator grants a time-bounded entitlement and creates a unique, single-use invitation tied to the approved business email. The customer accepts the invitation at `/customer.html`.

## Database migrations

Apply these files in numerical order to the D1 database bound as `LEADS_DB`:

1. `schema/0001_initial.sql`
2. `schema/0003_agent_operations.sql`
3. `schema/0004_sales_management.sql`
4. `schema/0005_general_operations.sql`
5. `schema/0006_lead_business_type.sql`
7. `schema/0008_unified_engine.sql`
9. `schema/0009_request_rate_limits.sql`
10. `schema/0010_customer_workspaces.sql`
11. `schema/0011_customer_password_recovery.sql`
12. `schema/0012_customer_account_lifecycle.sql`
13. `schema/0013_customer_sales_agent.sql`
14. `schema/0015_manual_payments.sql`
15. `schema/0016_prospect_intelligence.sql`
16. `schema/0017_customer_business_memory.sql`
17. `schema/0018_customer_revenue_outcomes.sql`

`docs/future/0014_workspace_sales_operations.sql` is a separate, currently unused schema for the next workspace-sales API iteration. Do not apply it to production until the application is migrated to those `workspace_*` tables; the current customer sales agent uses the `customer_sales_*` tables from migration 0013.

Use the dedicated `wrangler.migrations.toml` configuration so Wrangler reads `schema/` and excludes the reserved future schema. Verify with `npx wrangler d1 migrations list LEADS_DB --remote --config wrangler.migrations.toml`; apply pending active migrations with `npx wrangler d1 migrations apply LEADS_DB --remote --config wrangler.migrations.toml`. The production database has been schema-checked and its active migrations 0001 and 0003–0013 are recorded in `d1_migrations`. Back up production data before future schema changes. Migration 0010 provides customer accounts and workspaces; 0011 provides password recovery; 0012 provides lifecycle audit; 0013 provides the customer CRM and sales-agent tables.

## Cloudflare configuration

Repository settings:

- Pages project name: `nodus-official`
- Pages build command: `npm run build` (embeds current static assets into the advanced-mode Worker)
- Pages output directory: `.`
- Advanced-mode Worker: `_worker.js`
- D1 binding: `LEADS_DB`
- External model inference: not required; the Worker runs the native deterministic engine.
- Compatibility date: `2026-12-05`

Required secrets and variables:

| Name | Type | Purpose |
|---|---|---|
| `NODUS_ADMIN_TOKEN` | Secret | Founder API access and rate-limit keying |
| `NODUS_APP_URL` | Variable | Canonical HTTPS application origin |


## Engine API

All engine and founder operations require `Authorization: Bearer <NODUS_ADMIN_TOKEN>`.

- `GET /api/engine/policy` — read the founder execution policy. With no row, the kill switch defaults to engaged.
- `POST /api/engine/policy` — configure `pause_all`, allowlisted L2 actions, blocked actions and daily limits.
- `POST /api/engine/run` — execute the deterministic analysis pipeline against the current lead pipeline; any internal task creation requires the policy to permit it.
- `GET /api/agent/memory`, `POST /api/agent/memory` — founder memory.
- `POST /api/agent/sales` — native evidence-backed sales management review.
- `POST /api/agent/plan` — native 12-step decision pipeline and approval-gated plan.
- `GET/POST/PATCH /api/agent/tasks` — internal task management.
- `GET/POST/PATCH /api/agent/actions` — approval requests and approved internal task operations.

The native deterministic engine, decision intelligence, permissions, execution and verification are enforced by application code; no external model output is part of the operating path.

## Engineering and trust documentation

- [Platform architecture](./docs/PLATFORM_ARCHITECTURE.md) — current runtime, data flow, boundaries and readiness model.
- [System foundation](./docs/SYSTEM_FOUNDATION.md) — code ownership, request lifecycle and engineering principles.
- [Security and trust](./docs/SECURITY_AND_TRUST.md) — implemented controls, data handling and production gaps.
- [Agent runtime contract](./docs/AGENT_RUNTIME_CONTRACT.md) — scheduled sales-agent scope and acceptance criteria.
- [Launch gates](./docs/LAUNCH_GATES.md) — release checklist and evidence required for acceptance.

## Operations

See [OPERATIONS-RUNBOOK.md](./OPERATIONS-RUNBOOK.md) for Cloudflare Pages build settings, the exact D1 migration order, first-deployment checks and invitation-based customer onboarding. See [GTM-90-DAY.md](./GTM-90-DAY.md) for the evidence-led first-customer and recurring-revenue plan.

## Verification

Run locally with Node.js 22:

```sh
npm run check
npm test
npm run build
```

GitHub Actions runs syntax/interface checks, unit tests and the production Worker build on pushes and pull requests to `main`.


## Remaining launch gates

The following are implemented in code but are not yet production-accepted:

1. Verify active D1 migrations and that `/api/health` reports expected schema capabilities.
2. Run end-to-end D1 acceptance tests for invitation creation/expiry/replay, login, logout, password reset, workspace suspension, export, deletion and cross-workspace isolation.
3. Configure `NODUS_ADMIN_TOKEN` as a non-empty production secret. No shared customer activation secret is used; customers activate through one-time invitations. Confirm the founder console and invitation-based customer activation work before enabling the first customer.
4. Verify identity-checked password-reset delivery; links currently require manual sharing by the operator.
5. Complete customer support ownership, response targets, a documented retention schedule and reviewed customer contracts/privacy terms.
6. Verify backup restoration, monitoring, abuse controls, alerting and disaster-recovery procedures.
7. Complete independent security review and production acceptance testing.
8. Verify the actual Cloudflare Pages deployment, D1 binding and production secrets.
9. Validate real buyer demand, deliver paid engagements, measure customer outcomes and record actual revenue.

The founder's internal records remain separate from customer workspaces. Do not invite external customers or upload confidential business datasets until end-to-end isolation and security tests pass.

## CI and manual Cloudflare deployment

The checks workflow runs on pushes and pull requests to `main`. The Cloudflare deployment workflow runs on relevant changes to `main` after source checks and unit tests pass. It requires the `CLOUDFLARE_API_TOKEN` repository Actions secret; if that secret is absent, the workflow fails clearly instead of reporting a successful skipped deployment.

For a Cloudflare Dashboard launch, connect the `NodusOfficial/Nodus` repository to the Pages project, select branch `main`, set the build command to `npm run build` and the output directory to `.`. Configure the `LEADS_DB` D1 binding and the environment variables/secrets listed above for the production environment. Verify and apply migrations with `wrangler.migrations.toml` before testing the corresponding APIs. Set Node.js 22 for the build environment.

Deploy the scheduled sales agent separately after applying migration 0013 and verifying the D1 binding: `npx wrangler deploy --config wrangler.sales-agent.toml`. Confirm the Cron Trigger exists in Cloudflare and inspect Worker logs. The scheduled Worker is configured to process up to 50 active paid workspaces per invocation; paused workspaces are skipped. Confirm that the separate Worker has actually been deployed and its Cron Trigger is active before relying on scheduled runs. It creates internal tasks only.



## Product direction

NODUS remains platform-independent. Shopify and other business systems are optional adapters, not prerequisites or the product boundary. Prioritise integrations only when a paying customer's workflow requires them. The core product is the persistent business context, intelligence, decision, execution, verification and audit system.


## Production deployment target

Cloudflare Pages, Workers and D1 are the supported production infrastructure for NODUS. Core analysis does not require an external model-inference provider. The repository contains no Vercel deployment configuration.


## NODUS core interface

The public experience uses an obsidian and olive foundation with warm champagne-gold accents, editorial typography, restrained motion and evidence-led product demonstrations. The root homepage is the canonical public product page. The Cloudflare Pages build embeds the current public pages and SEO assets into the advanced-mode Worker.
