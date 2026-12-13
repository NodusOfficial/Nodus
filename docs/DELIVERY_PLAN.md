# NODUS Operator — Delivery and Acceptance Gates

## Product definition
NODUS is a business intelligence and operations factory. Customers speak to one Central Intelligence system. Central Intelligence interprets the business need, plans work, supervises five internal specialist systems, verifies outputs and delivers results. Customers do not speak to or manage the specialist workforce. The NODUS owner supervises Central Intelligence and the full factory through a private operator console.

See `docs/NODUS_OPERATING_MODEL.md` for the role model, customer interface, feedback loop and trust contract.

## Current branch implementation
- Integrated Next.js customer application with public entry, authentication and private workspace.
- Customer workspace is being shifted from an agent-oriented dashboard to a Central Intelligence front office.
- Customer objective brief posts a bounded business outcome to Central Intelligence and creates a durable work-request record linked to its execution cycle.
- Free work is deterministic and capped at one objective per UTC day; advanced work is capped at five objectives per UTC day. Model-assisted planning/synthesis requires explicit server-side opt-in via `NODUS_ENABLE_MODEL_PLANNING=true` and an available provider key.
- Central Intelligence now invokes a bounded objective planner (model-assisted when an API key exists; deterministic fallback otherwise) and records the plan in the activity ledger.
- The five specialist systems remain internal: Memory, Opportunity, Risk, Recommendation and Verification.
- Specialist micro-operations have durable task records, bounded retries, hashes and execution receipts.
- Opportunity and Risk work runs in bounded batches.
- Central Intelligence supervises source ownership, rule registration, observed source values and output contracts.
- Verification independently reloads source rows. Only accepted recommendations are published.
- Customer operations view presents objective cycles and delivered work, not specialist chat windows or an agent directory.
- Deliverable actions include factual correction, quality issue, operating preference and outcome feedback. Feedback is written to the tenant feedback stream consumed by subsequent Central Intelligence planning.
- Private `/factory` console is gated by authenticated email matching `NODUS_ADMIN_EMAIL`. It exposes organizations, cycles, failures and specialist micro-operations for owner supervision.
- Event-triggered analysis after record changes and hourly scheduled analysis endpoint are present, subject to access and schedule gates.
- Business records: clients, projects, tasks and opportunities; CSV import is bounded.
- Demo uses fictional data and must remain clearly separated from customer workspaces.
- No CRM, ATS, email, WhatsApp, calendar or external messaging integrations are implemented.
- No fully autonomous external actions are enabled. Consequential actions require human approval.

## Important limitations
- Specialist engines currently perform bounded deterministic analyses. The planner can use a model to interpret and decompose objectives, but that does not make the current release a general autonomous workforce.
- The business context is only as complete as records supplied by the customer. NODUS cannot monitor disconnected systems.
- Recruitment-specific candidate, job, interview and placement entities are not yet implemented. The current model can represent accounts, projects, tasks and opportunities only.
- The current free infrastructure target is a controlled demo and early pilot, not unlimited inference, guaranteed uptime, production SLA or business-critical continuity.
- A free model fallback is not equivalent to frontier-model reasoning. Do not promise unlimited free advanced work.
- Subscription checkout, included monthly usage credits, metered overages, pre-run cost estimates and billing reconciliation are not implemented. Daily run caps are temporary safety limits, not a complete usage-credit system. Do not claim subscription billing is complete.
- No successful end-to-end real customer cycle or two-tenant isolation test has yet been recorded.

## Constrained-resource deployment target
Preferred target: Cloudflare Workers + Workflows + Queues, with the existing Supabase Postgres/Auth project retained as source of truth. Keep the existing Next.js app and validate adapter compatibility before migrating. Use the Cloudflare free tier for bounded preview/pilot traffic only. Supabase Free may pause inactive projects and does not provide production backup guarantees. Keep model-assisted planning disabled unless the operator explicitly configures `NODUS_ENABLE_MODEL_PLANNING=true`; daily objective caps remain enforced. Do not upgrade plans or incur model spend without explicit budget authorization.

## Release gates
1. Typecheck, unit tests and all production builds pass on the latest branch commit.
2. Browser smoke tests pass for public site, authentication, workspace, objective submission, business records, deliverables, feedback and private factory console.
3. A real tenant signs up, confirms email, creates a workspace and enters/imports source records.
4. One objective run persists an interpreted plan and bounded assignments.
5. Specialist micro-operation receipts exist for the relevant agents, including failures/retries where tested.
6. Verification rejects deliberately stale or mismatched source evidence.
7. A verified deliverable is published with source evidence, then user feedback is stored and consumed by a subsequent run.
8. Two separate organizations cannot read or mutate one another's data.
9. Scheduled and event-triggered cycles cannot duplicate active work or exceed configured budgets.
10. Billing and usage controls enforce explicit limits before paid/advanced work.
11. Cloudflare deployment is configured and smoke-tested without exposing service-role keys or other secrets.
12. A repeatable client demonstration uses truthful capabilities and clear data limitations.

## Release status
The rebuild branch is still under development. Do not merge to `main`, represent the product as production-ready, or claim all release gates have passed until the evidence above exists.
