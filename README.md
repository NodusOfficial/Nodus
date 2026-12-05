# NODUS

NODUS is building an intelligent business operations platform: persistent business context, supervised agent planning, revenue operations and a founder-controlled command plane.

## Current repository capabilities

- Public website with validated enquiry intake.
- Cloudflare Pages Functions API routing (standard Pages Functions mode).
- D1-backed sales pipeline with founder-authenticated lead listing and updates.
- Persistent founder-entered business memory.
- Workers AI-backed business planning using saved memory.
- Read-only sales intelligence copilot over the inbound pipeline.
- Private founder console at `/founder.html` for lead review, memory management and plan generation.

**This is a controlled founder preview, not a complete production SaaS.** Customer authentication, tenant isolation for customer accounts, autonomous external execution, Shopify ingestion, customer workspace, subscription billing, payment processing, support tooling and production monitoring are not implemented. Do not sell or describe those capabilities as live.

## Cloudflare Pages setup

1. Connect `NodusOfficial/Nodus` to a Cloudflare Pages project.
2. Framework preset: **None**. Build command: leave blank. Build output directory: `/` (repository root). Do not add a root `_worker.js`; the project uses the standard `functions/` directory.
3. Create a D1 database and bind it to the Pages project as `LEADS_DB`. Existing deployments using `NODUS_DB` are also supported by the API.
4. Apply migrations in order:
   - `schema/0001_initial.sql`
   - `schema/0003_agent_operations.sql`
   - `schema/0004_sales_management.sql`
5. Add the Pages secret `NODUS_ADMIN_TOKEN` with a long random value. Never commit it or place it in public client code.
6. Add a Workers AI binding named exactly `AI` under Pages project **Settings → Functions → Bindings → Add → Workers AI**. Redeploy after adding bindings.
7. Deploy and verify `GET /api/health`. Submit a test enquiry and confirm it appears in D1.
8. Open `/founder.html`, enter the admin token, and test lead review, memory creation and plan generation. The `/sales.html` desk also provides the read-only sales copilot.

Workers AI usage may incur charges under the connected Cloudflare account. Review model availability, account limits and pricing before enabling routine use.

## APIs

- `GET /api/health` — reports configured bindings; not a production-readiness certificate.
- `POST /api/leads` — validates and stores public enquiries in D1.
- `GET /api/sales/summary` — founder-only pipeline totals, stage values, overdue follow-ups and task counts.
- `POST /api/agent/sales` — founder-only AI sales management review: opportunity priorities, follow-up queue, evidence-linked draft messages, risks and operator actions. It does not send messages or modify records.
- `GET /api/sales/leads` — founder-only lead list. Requires `Authorization: Bearer <NODUS_ADMIN_TOKEN>`. Supports `status` and `limit`.
- `PATCH /api/sales/leads` — founder-only lead update. Accepts `{ "id": "...", "status": "qualified", "sales_notes": "..." }`. Statuses: `new`, `qualified`, `contacted`, `pilot`, `won`, `lost`.
- `POST /api/agent` — read-only sales copilot over recent lead records.
- `GET /api/agent/memory` — founder-only persistent business memory list.
- `POST /api/agent/memory` — saves a memory record with `{ "key": "...", "value": "..." }`.
- `POST /api/agent/plan` — uses Workers AI and saved memory to create and persist a structured operating plan. No external action is executed.
- `GET /api/agent/plan` — founder-only recent plan history.

## Security and operational limits

The founder console is a single-founder administrative preview, not customer authentication or multi-tenant access. Protect the admin token. Add rate limiting and abuse monitoring to public lead intake, privacy/consent terms, retention controls, alerting, backup/recovery and an independent security review before public campaigns. Do not store customer credentials or sensitive personal data in founder memory.

## Remaining product gates

1. Customer identity, tenant isolation, membership and role-based permissions.
2. Consent-based Shopify ingestion and a canonical merchant data model.
3. Durable workflow runtime: jobs, retries, idempotency, approvals, execution evidence and rollback paths.
4. Tool registry with least privilege and explicit human approval for consequential external actions.
5. Customer workspace and founder command plane backed by the same authorized services.
6. Subscription billing, entitlements, metering, receipts and support.
7. End-to-end tests, monitoring, incident response and production security review.

The first commercial release is a founder-led sales management workspace. Shopify and other CRM integrations are optional later additions, not prerequisites. Customer payments may be collected manually through PayPal; the platform does not claim to process payments until a verified integration exists.
