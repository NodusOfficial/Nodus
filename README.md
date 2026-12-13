# NODUS

NODUS is an operational intelligence system for service businesses. It connects clients, projects, opportunities and tasks; detects neglected opportunities and operational risks; and publishes verified, evidence-backed next actions.

## Product contract

NODUS answers: What matters now? Which opportunities are being neglected? What is at risk? What should happen next, and what evidence supports it?

The first market is agencies, consultancies, recruiting firms and similar service businesses. NODUS is not a CRM replacement, chatbot or generic task board.

## Runtime

- Cloudflare Pages and Pages Functions.
- Cloudflare D1 through the existing `LEADS_DB` binding.
- Existing customer accounts, sessions, invitations, entitlements and business profiles.
- New workspace-scoped client, project, task, opportunity and recommendation records.
- Deterministic analysis, source evidence verification and stale-recommendation cleanup.
- A separate 15-minute scheduled Worker for recurring analysis. A public operational audit and access-request workflow feed reviewed prospects into the operator console.

## Checks and deployment

Use Node.js 22. Run `npm test`, `npm run check` and `npm run build`. Apply pending D1 migrations `0018`, `0019` and `0020` only to the isolated preview database first. The Pages project build output is the repository root.

Deploy the scheduled analysis Worker separately with `npx wrangler deploy --config wrangler.analysis-agent.toml` after validating its database binding. Do not point preview at production D1.

## Access

Customer workspaces use operator-issued invitations and existing manual entitlements. See `docs/ACCESS.md`. Prospects can run the self-reported diagnostic at `/audit.html` and request access at `/request-access.html`. The unlinked operator console is served at `/ops/`. Do not expose the admin token or enable public self-registration for the paid workspace.

## Boundaries

NODUS analyses records entered by the customer. It does not send messages, write to third-party systems, initiate payments or guarantee commercial outcomes. A recommendation is not an executed action. Cron configuration in source does not prove the scheduled Worker has been deployed or is running.
