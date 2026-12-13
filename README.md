# NODUS

NODUS is an operational intelligence system for service businesses. It connects clients, projects, opportunities and tasks; detects neglected opportunities and operational risks; and publishes verified, evidence-backed next actions.

## Product contract
NODUS answers: What matters now? Which opportunities are being neglected? What is at risk? What should happen next, and what evidence supports it?

The first market is agencies, consultancies, recruiting firms and similar service businesses. NODUS is not a CRM replacement, chatbot or generic task board.

## Runtime
Cloudflare Pages + Pages Functions, Cloudflare D1, deterministic analysis and evidence verification. Model interpretation is optional and never authoritative for facts, calculations or permissions.

## Local checks
Run `npm test` and `npm run check` with Node.js 22. Apply the migration in `schema/` to the D1 database bound as `NODUS_DB`.

## Boundaries
The first release analyses records entered by the customer. It does not send messages, write to third-party systems, initiate payments or guarantee commercial outcomes. A recommendation is not an executed action.