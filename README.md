# NODUS

NODUS is building an intelligent business operations platform: persistent business context, supervised agent planning, revenue operations and a founder-controlled command plane.

## Current verified scope

- Public website and business-enquiry capture.
- Cloudflare Pages deployment with a custom advanced-mode Worker router.
- D1-backed sales pipeline and founder-authenticated lead updates.
- Persistent founder-entered business memory.
- Workers AI-backed business planning using saved memory.
- Read-only sales intelligence copilot over inbound enquiries.
- Private founder console at `/founder.html` and sales desk at `/sales.html`.

**This is a controlled founder preview, not a complete production SaaS.** Customer authentication, customer tenant isolation, autonomous external execution, Shopify ingestion, customer workspace, subscription billing, payment processing, support tooling and production monitoring are not implemented. Do not sell or describe those capabilities as live.

## Cloudflare deployment

The current Cloudflare project is a Direct Upload Pages project. Cloudflare's GitHub installation currently rejects Git-source connection, so repository pushes do not trigger automatic deployments. Deployments are being uploaded directly from the official repository.

The live runtime is `_worker.js` in Pages advanced mode. It serves static files through the Pages `ASSETS` binding and routes API requests. **When `_worker.js` is present, Cloudflare ignores the `functions/` directory.** The files under `functions/` are kept as modular source/reference handlers; update the advanced-mode runtime when changing deployed API behavior.

Project: `nodus-official`
- Production URL: https://nodus-official.pages.dev
- Current validation preview: https://nodus-validation.nodus-official.pages.dev

Bindings:
- D1: `LEADS_DB` → `nodus-official`
- Workers AI: `AI`
- Secret: `NODUS_ADMIN_TOKEN` (must be a non-empty secret for founder-only endpoints)

The D1 schema was applied and verified. Migrations:
1. `schema/0001_initial.sql`
2. `schema/0003_agent_operations.sql`

The database smoke test verified lead insertion/update, persistent memory insertion, agent-run insertion and JSON objective retrieval. Temporary test records were deleted.

## APIs

- `GET /api/health` — reports configured bindings, not production certification.
- `POST /api/leads` — validates and stores public enquiries.
- `GET /api/sales/leads` — founder-only lead list; requires `Authorization: Bearer <NODUS_ADMIN_TOKEN>`.
- `PATCH /api/sales/leads` — founder-only lead update; accepts `id`, `status`, and `sales_notes`.
- `POST /api/agent` — read-only sales copilot over recent lead records.
- `GET /api/agent/memory` and `POST /api/agent/memory` — founder-only persistent business memory.
- `GET /api/agent/plan` and `POST /api/agent/plan` — saved business planning runs. Proposed actions are not executed and require approval.

## Operational limits

The founder console is a single-founder administrative preview, not customer authentication or multi-tenant access. Protect the admin token. Add rate limiting and abuse monitoring to public lead intake, privacy/consent terms, retention controls, alerting, backup/recovery and an independent security review before public campaigns. Workers AI usage may incur charges. Do not store customer credentials or sensitive personal data in founder memory.

## Remaining launch gates

1. Customer identity, tenant isolation, membership and role permissions.
2. Consent-based Shopify ingestion and a canonical merchant data model.
3. Durable workflow runtime: jobs, retries, idempotency, approvals, execution evidence and rollback.
4. Least-privilege tool registry and explicit approval for consequential external actions.
5. Customer workspace and customer-specific command plane.
6. Subscription billing, entitlements, metering, receipts and support.
7. End-to-end production tests, monitoring, incident response and security review.

The first commercial release must prove a measurable Shopify merchant outcome with real data and reliable delivery before expanding scope.
