# NODUS

NODUS is building an intelligent business operations platform: persistent business context, supervised agent execution, revenue operations and a founder-controlled command plane.

## Implemented foundation

- Responsive public website and NODUS identity.
- Cloudflare Pages Functions health endpoint.
- Validated public lead intake backed by D1.
- Private sales desk at `/sales.html` for pipeline review, qualification and notes.
- Authenticated, read-only Sales Intelligence Copilot at `POST /api/agent`. It analyses the latest 100 leads through the Cloudflare Workers AI binding. It cannot send messages or change records.
- Initial D1 schema for leads, lead activities and agent-run records.

## Product boundary

This is a controlled commercial preview, **not a complete multi-tenant SaaS**. Customer sign-in, tenant isolation, Shopify OAuth/webhooks, durable workflow execution, customer workspaces, subscriptions, payment webhooks, metering and production observability are not yet implemented. Do not sell these as live capabilities.

## Cloudflare Pages deployment

Connect **NodusOfficial/Nodus** to a Cloudflare Pages project, production branch `main`, with no build command and repository root (`/`) as the output directory.

Bind the D1 database as `LEADS_DB` in both production and preview environments. The official database is `nodus-official`. Apply `schema/0001_initial.sql` using the D1 console or Wrangler.

Configure:
- `NODUS_ADMIN_TOKEN`: secret text; generate a long random value and keep it out of Git. Used by the private sales desk and copilot.
- `NODUS_AGENT_MODEL`: optional plain-text Workers AI model identifier. Default: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.
- Bind Cloudflare Workers AI as `AI`.

Verify after deployment: `GET /api/health`; submit a test enquiry; open `/sales.html`; change a lead stage; ask the copilot to summarise the pipeline.

## Security

Never put model keys, payment secrets or connector credentials in browser code or Git. Use Cloudflare secrets and server-side bindings. The admin token is sent over HTTPS in an Authorization header and held only in page memory. Add rate limiting, abuse monitoring, retention policy, privacy/consent copy and a proper identity provider before public lead campaigns or multi-user access.

The current sales copilot is read-only. External actions require explicit permissions, an auditable workflow and human approval.

## API

- `GET /api/health` — configured infrastructure status.
- `POST /api/leads` — validated public lead intake.
- `GET /api/sales/leads` — authenticated pipeline list; optional `?status=new`.
- `PATCH /api/sales/leads` — authenticated stage and sales-note updates.
- `POST /api/agent` — authenticated, read-only sales intelligence copilot.
