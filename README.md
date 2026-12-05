# NODUS

NODUS is an intelligent business operations platform: persistent business context, supervised agent execution, revenue operations and a founder-controlled command plane.

## Current repository state

This repository contains the first deployable product foundation:
- Responsive public website and product narrative
- Product architecture and command-centre concept preview
- Cloudflare Pages Functions health endpoint
- Validated lead-intake API backed by Cloudflare D1 when configured
- Initial D1 lead schema

**This is not yet a production AI agent or a complete paid SaaS.** Authentication, tenant isolation, agent orchestration, model routing, integrations, billing, customer workspace, observability and approval policies remain implementation work. The website labels its command-centre preview accordingly.

## Deploy on Cloudflare Pages

1. Connect `NodusOfficial/Nodus` to Cloudflare Pages.
2. Framework preset: **None**. Build command: leave blank. Build output directory: `/` (repository root).
3. Add a D1 database named `nodus-leads`, apply `schema/leads.sql`, and bind it to the Pages project as `LEADS_DB`.
4. Replace the placeholder D1 database ID in `wrangler.toml` if using Wrangler-managed configuration. Do not commit secrets.
5. Deploy and verify `/api/health`. Submit a test enquiry and confirm it appears in D1.

## Environment and security

Never put model keys, payment secrets or connector credentials in browser code or Git. Use Cloudflare secrets and server-side bindings. Add rate limiting, abuse monitoring, retention policy and privacy/consent copy before public lead campaigns.

## Product build sequence

1. Secure tenant identity, membership, role permissions and audit events.
2. Business context model and connector ingestion with explicit consent.
3. Durable workflow runtime: jobs, retries, idempotency, approvals and evidence.
4. Agent tool registry with least privilege and human approval for external actions.
5. Customer workspace and founder command plane over the same APIs with strict authorization.
6. Billing, entitlements, metering, support and operational observability.
7. Launch one measurable workflow to a narrow customer segment; validate willingness to pay before expanding scope.

## API

- `GET /api/health` — deployment and configuration status.
- `POST /api/leads` — stores validated enquiries in D1 when `LEADS_DB` is bound.
