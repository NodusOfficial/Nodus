# NODUS

NODUS is an operational intelligence system for service businesses. It connects clients, projects, opportunities and tasks; detects neglected opportunities and operational risks; and publishes verified, evidence-backed next actions.

## Product contract
NODUS answers: What matters now? Which opportunities are being neglected? What is at risk? What should happen next, and what evidence supports it?

The first market is agencies, consultancies, recruiting firms and similar service businesses. NODUS is not a CRM replacement, chatbot or generic task board.

## Runtime
Cloudflare Pages + Pages Functions, Cloudflare D1 (`LEADS_DB`), deterministic analysis and evidence verification. The workspace includes persistent business memory. The separate `workers/analysis-agent.js` Worker runs bounded analysis on a 15-minute Cron Trigger when deployed.

## Local checks
Run `npm test` and `npm run check` with Node.js 22. Apply pending migrations in `schema/` to the existing `LEADS_DB` binding. Deploy the scheduled analysis Worker separately with `npx wrangler deploy --config wrangler.analysis-agent.toml` after applying migrations through `0021`.

## Boundaries
The first release analyses records entered by the customer. It does not send messages, write to third-party systems, initiate payments or guarantee commercial outcomes. A recommendation is not an executed action. A Cron configuration in source does not prove the Worker has been deployed or is running.
