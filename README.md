# NODUS

NODUS is an AI systems startup building coordinated networks of specialised intelligence agents. NODUS Operator is its first commercial system: a multi-agent operational intelligence layer for service businesses that analyses business context, identifies neglected opportunities and operational risks, and publishes evidence-verified next actions.

## Product contract

NODUS answers: What matters now? Which opportunities are being neglected? What is at risk? What should happen next, and what evidence supports it?

The first market is agencies, consultancies, recruiting firms and similar service businesses. NODUS is not a CRM replacement, chatbot or generic task board.

## Runtime

- Cloudflare Pages and Pages Functions.
- Cloudflare D1 through the existing `LEADS_DB` binding.
- Existing customer accounts, sessions, invitations, entitlements and business profiles.
- New workspace-scoped client, project, task, opportunity, conversation, document and recommendation records.
- A recommendation-to-action workflow that converts verified findings into idempotent, evidence-linked, workspace-scoped tasks with an activity audit trail.
- A multi-agent orchestration runtime with nine independent micro-agents covering stalled opportunities, next-step integrity, client engagement, project risk, task deadlines, task ownership, pipeline quality, portfolio patterns and business knowledge; bounded Cloudflare Workers AI reasoning; independent exact-evidence verification; central supervisory challenge and ranking; execution traces; feedback history; and stale-recommendation cleanup.
- A preview-only scheduled Worker, triggered every 15 minutes and capped to one full analysis per active workspace every 24 hours. It runs the same nine-specialist intelligence cycle, source recheck, supervisory gate and per-agent task receipts. A public operational audit and access-request workflow feed reviewed prospects into the operator console.

## Checks and deployment

Use Node.js 22. Run `npm test`, `npm run check` and `npm run build`. The preview database has migrations through `0026_recommendation_actions.sql`, including orchestration accountability, feedback, queued analysis, business-memory sources and idempotent recommendation-to-task conversion. Production has not been migrated. The Pages project build output is the repository root.

The preview scheduled Worker is deployed as `nodus-analysis-agent-preview` with preview D1 and Workers AI bindings. Its `/health` endpoint is `https://nodus-analysis-agent-preview.dhairytopia.workers.dev/health`. It runs every 15 minutes but analyses each eligible workspace no more than once per 24 hours. The production Worker is not deployed.

## Access

Customer workspaces use operator-issued invitations and existing manual entitlements. See `docs/ACCESS.md`. Prospects can run the self-reported diagnostic at `/audit.html` and request access at `/request-access.html`. The unlinked operator console is served at `/ops/`. Do not expose the admin token or enable public self-registration for the paid workspace.

## Boundaries

NODUS analyses records entered by the customer. It does not send messages, write to third-party systems, initiate payments or guarantee commercial outcomes. A verified recommendation can be explicitly converted into one idempotent, evidence-linked workspace task. That is an internal NODUS action; external communications and third-party writes are not enabled. The preview cron trigger is configured in Cloudflare. Production scheduling remains disabled.


## Specialist intelligence runtime

The manual or event-queued analysis cycle executes nine task-specific agents concurrently, consolidates duplicate findings, checks every candidate against current source fields, then passes supported candidates to a central supervisory model that may only retain, reject or rank known findings. Customer feedback is persisted and may influence future prioritisation without overriding evidence. New or changed business records enqueue a debounced background analysis cycle. Each orchestration and agent execution is recorded per workspace. Model-generated findings must cite exact current workspace fields and pass the independent verifier; unavailable or malformed model output falls back to deterministic analysis. See `engine/orchestrator.js`, `engine/supervisor.js` and `engine/agents/`.
