# NODUS

NODUS is an intelligent business operations platform: persistent business context, supervised agent execution, revenue operations and a founder-controlled command plane.

## Verified repository state

The repository currently contains:
- Responsive public website and product narrative.
- Cloudflare Pages Functions health endpoint.
- Validated lead-intake API backed by D1 when configured.
- Authenticated founder sales-pipeline API for reading and updating leads.
- Initial lead schema and additive sales-operations migration.

**This is not yet a production AI agent or a complete paid SaaS.** Customer authentication, tenant isolation, model-backed agent orchestration, commerce integrations, customer workspace, founder UI, billing, observability and production security review remain incomplete. Do not represent the current repository as a launched paid product.

## Cloudflare Pages deployment

1. Connect `NodusOfficial/Nodus` to a new Cloudflare Pages project.
2. Framework preset: **None**. Build command: leave blank. Build output directory: `/` (repository root).
3. Create a D1 database and bind it to the Pages project as `LEADS_DB`.
4. Apply migrations in order:
   - `schema/leads.sql`
   - `schema/0002_sales_operations.sql`
5. Set the Pages secret `NODUS_ADMIN_TOKEN` to a long, randomly generated value. Never commit it or expose it in browser code.
6. Deploy, then verify `GET /api/health` and submit a test enquiry through the website. Confirm the row exists in D1.
7. Verify the founder API with an authorized server-side request. Do not put the admin token into a public web page.

## API

- `GET /api/health` — reports configured infrastructure and explicitly marks missing product capabilities.
- `POST /api/leads` — validates and stores public enquiries in D1.
- `GET /api/sales/leads` — founder-only lead list; requires `Authorization: Bearer <NODUS_ADMIN_TOKEN>`. Supports optional `status` and `limit` query parameters.
- `PATCH /api/sales/leads` — founder-only lead update; accepts `{ "id": "...", "status": "qualified", "sales_notes": "..." }`. Valid statuses: `new`, `qualified`, `contacted`, `pilot`, `won`, `lost`.

## Security and launch limits

The sales API is a single-founder administrative surface, not multi-tenant customer authentication. Protect the admin token as a secret. Before public sales campaigns, add rate limiting and abuse monitoring to lead intake, privacy/consent terms, retention rules, operational alerting and a security review. Never put model keys, payment secrets or connector credentials in browser code or Git.

## Remaining product gates

1. Customer identity, tenant isolation, membership and role permissions.
2. Business context model and consent-based Shopify data ingestion.
3. Durable workflow runtime: jobs, retries, idempotency, approvals and evidence.
4. Model-backed agent with a tool registry, least privilege and human approval for external actions.
5. Customer workspace and founder command plane over authorized APIs.
6. Subscription billing, entitlements, metering and support.
7. End-to-end tests, monitoring, recovery and production security review.

The first commercial release should prove one measurable Shopify merchant outcome before the platform expands into a broad autonomous business operating system.
