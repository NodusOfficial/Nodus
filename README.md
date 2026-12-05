# NODUS

NODUS is building an intelligent business operations platform: persistent business context, supervised agent execution, revenue operations and a founder-controlled command plane.

## Live controlled preview

- Public website: https://nodus-official.pages.dev
- Private sales desk: https://nodus-official.pages.dev/sales.html
- Health endpoint: https://nodus-official.pages.dev/api/health

## Implemented

- Responsive public website and NODUS identity.
- Cloudflare Pages deployment with a self-contained advanced Worker.
- Public lead intake backed by Cloudflare D1.
- Private sales desk with pipeline review, qualification stages and internal notes.
- Authenticated, read-only Sales Intelligence Copilot using Cloudflare Workers AI. It analyses up to 100 recent leads, can draft follow-up language and recommend priorities, but cannot send messages or change records.
- D1 schema for leads, lead activities and agent-run records.
- Server-side admin-token validation and basic request validation.

## Product boundary

This is a **controlled commercial preview**, not a complete multi-tenant SaaS. Customer sign-in, tenant isolation, Shopify OAuth/webhooks, durable workflow execution, customer workspaces, subscriptions, payment webhooks, metering and production observability are not implemented. Do not sell these as live capabilities. The public product interface is an architectural preview; the sales desk and lead intake are the live workflows.

## Cloudflare resources

- Pages project: `nodus-official`
- D1 database: `nodus-official`
- D1 binding: `LEADS_DB`
- Workers AI binding: `AI`
- Admin secret: `NODUS_ADMIN_TOKEN`

The production and preview environments have the D1 and AI bindings. The admin token is configured as a Cloudflare secret and is never committed to Git.

## Automatic deployment

The Pages project was created as a Direct Upload project because Cloudflare's Git installation returned an internal error while connecting the organisation repository. Direct Upload projects cannot later be converted to Git-integrated Pages projects.

The repository therefore includes a GitHub Actions deployment workflow. To enable automatic deployment after every push to `main`:

1. Create a Cloudflare API token with Account **Cloudflare Pages: Edit** permission.
2. Add it to the GitHub repository as an Actions secret named `CLOUDFLARE_API_TOKEN`.
3. The workflow uses the account ID and project name already defined in the repository.

The workflow regenerates the embedded static asset map from the current HTML, CSS and JavaScript before deploying with Wrangler. The current live deployment was uploaded and verified directly.

## Local deployment

Install Wrangler, then run:

```bash
node scripts/build-worker.mjs
npx wrangler pages deploy . --project-name nodus-official --branch main
```

The `wrangler.toml` file defines the D1 and Workers AI bindings. Do not put `NODUS_ADMIN_TOKEN` or other secrets in that file.

## Security

Never put model keys, payment secrets or connector credentials in browser code or Git. Use Cloudflare secrets and server-side bindings. The admin token is sent over HTTPS in an Authorization header and held only in page memory. Add rate limiting, abuse monitoring, retention policy, privacy/consent copy and a proper identity provider before public lead campaigns or multi-user access.

The current sales copilot is read-only. External actions require explicit permissions, an auditable workflow and human approval.

## API

- `GET /api/health` — configured infrastructure status.
- `POST /api/leads` — validated public lead intake.
- `GET /api/sales/leads` — authenticated pipeline list; optional `?status=new`.
- `PATCH /api/sales/leads` — authenticated stage and sales-note updates.
- `POST /api/agent` — authenticated, read-only sales intelligence copilot.
