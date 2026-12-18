# ARCHIVED — Former AI-assisted NODUS build brief

> **Superseded on 18 December 2026.** This document records an earlier model-assisted implementation direction. Do not follow its Workers AI, Meta Llama, or hosted-model instructions. The current implementation target is the native deterministic commitment intelligence described in [README.md](../README.md), [PLATFORM_ARCHITECTURE.md](./PLATFORM_ARCHITECTURE.md), and [LAUNCH_GATES.md](./LAUNCH_GATES.md). The current engine is specialised operational reasoning, not a trained general-purpose foundation model. Its production deployment and customer acceptance remain pending.

**Repository:** https://github.com/NodusOfficial/Nodus  
**Production runtime:** Cloudflare Pages advanced-mode Worker + Cloudflare D1 + Workers AI.  
**Product:** NODUS — an Autonomous Revenue Intelligence Platform.  
**Commercial objective:** turn qualified business sales data into verified operational outcomes and recurring customer value.  
**Your ownership:** public website, product experience, engine/ecosystem integration and end-to-end product coherence. Do not duplicate or replace the existing agent core without first reviewing its contracts.

## 0. Non-negotiable working rules

1. Work in the existing `NodusOfficial/Nodus` repository and current `main` branch unless instructed otherwise. Inspect the complete repository before editing.
2. Do not create a superficial redesign, static mockup, disconnected dashboard, generic chatbot or marketing-only site. Every public promise must map to a real, tested capability.
3. Do not claim that NODUS is autonomous, integrated, deployed, secure, compliant, revenue-generating or better than a competitor unless you can demonstrate the exact behaviour and evidence.
4. Preserve Cloudflare as the production platform. Do not migrate the commercial runtime to Vercel. Keep the Pages Worker, D1, Workers AI and scheduled sales Worker coherent.
5. Preserve the existing deterministic sales-analysis core, tenant boundaries, server-side one-time invitation validation and fail-closed permission model. Refactor only with tests and migration compatibility.
6. Do not commit credentials, tokens, webhook secrets, customer data, private keys or environment values. Never request that the founder paste secrets into prompts, source files or GitHub issues.
7. Do not change live database schemas or deploy to production without a migration plan, backup, explicit environment confirmation and rollback path.
8. Build for a small team with near-zero operating budget. Prefer existing Cloudflare bindings and low-cost components. Do not introduce paid services as hard dependencies without a cost and fallback analysis.
9. Do not scrape sites, bypass access controls, copy proprietary layouts, code, text, brand assets or product flows. Benchmark public information and produce original work.
10. Finish coherent working increments, run checks, report commits, test evidence, unresolved blockers and exact founder actions. Never report a task as complete because a page merely renders.

## 1. First: conduct a serious market and product benchmark

Research the current public websites, product documentation, demos, pricing pages, customer stories and public technical material of relevant companies. The phrase “all websites on earth” is not a meaningful research boundary; build a broad, representative benchmark and explain its coverage. Include, at minimum:

- AI agent platforms and agent builders: OpenAI, Anthropic, Google, Microsoft, Salesforce Agentforce, HubSpot AI, Intercom, Zapier Agents, n8n, LangGraph/LangChain, CrewAI, Relevance AI, Lindy and comparable current leaders.
- Sales intelligence and revenue operations: Gong, Clari, Outreach, Salesloft, Apollo, HubSpot Sales Hub, Salesforce Sales Cloud, Pipedrive, Attio, Close and comparable current leaders.
- Commerce and merchant operations: Shopify, Shopify Magic/Sidekick, Gorgias, Klaviyo, Triple Whale, Rebuy and relevant commerce automation providers.
- Agentic workflow and browser execution companies: TinyFish, Spicrawl, Browser Use, Adept (where current public material exists), MultiOn and other relevant companies.
- High-quality B2B SaaS websites: benchmark clear positioning, product explanation, interactive demos, proof, pricing, trust, onboarding, accessibility, performance and conversion patterns.

For each relevant competitor, record:
- target customer and use case;
- primary job-to-be-done and measurable outcome;
- product surface and actual capabilities;
- agent autonomy and human approval model;
- integrations and data requirements;
- onboarding friction and time-to-value;
- pricing/packaging where publicly disclosed;
- trust, privacy, security and governance claims;
- strongest product/website patterns;
- limitations, gaps and opportunities for NODUS.

Use dated sources and direct links. Distinguish verified product features from marketing claims. Do not fabricate competitor weaknesses or imply that NODUS has capabilities it does not have. Deliver a concise benchmark matrix and a strategic product decision memo. Do not spend days researching: research enough to make concrete design decisions, then implement.

## 2. Define the actual NODUS product

NODUS is not a general-purpose AI assistant. It is a persistent, supervised sales-operations operator for a business. Its core loop is:

**Connect/import data → understand business context → diagnose sales pipeline → prioritise opportunities → propose work → request approval where needed → execute authorised work → verify outcomes → update memory and operating plan.**

The initial product must be useful without Shopify. A customer can start with a validated CSV import and later connect systems when there is a real customer need.

The first commercial customer segment should be narrow enough to serve well: small and growing businesses with an existing sales pipeline in a CRM or spreadsheet and recurring follow-up/pipeline-management pain. Do not market to every industry at launch.

### Required functional areas

A. Business context and memory
- Company profile, product/service, ICP, geography, sales process, goals, constraints, pricing rules, policies, tone, team roles and time zone.
- Typed memory: verified facts, assumptions, forecasts, preferences, policies and recommendations kept distinct.
- Every stored fact needs provenance, timestamp, source and confidence; allow correction, supersession, export and deletion.
- Customer memory is tenant-isolated. Never use one tenant's context in another tenant's prompt.

B. Sales data plane
- CSV import with preview, validation, duplicate detection, field mapping, error report and rollback.
- Normalise leads, contacts, accounts, opportunities, stages, activities, owners, currencies, timestamps, tasks and notes.
- Preserve source IDs and source timestamps. Do not silently overwrite newer records.
- Clearly show data freshness, missing fields and import errors.

C. Sales intelligence
- Lead qualification against customer-defined ICP and criteria; show missing evidence rather than inventing fit.
- Pipeline hygiene: stale deals, overdue follow-ups, missing next steps, missing owners, duplicates, stage inconsistency and close-date issues.
- Opportunity prioritisation with transparent deterministic scores and evidence.
- Forecast only from explicit data and disclosed assumptions; separate pipeline value from weighted pipeline and realised revenue.
- Weekly operating review: conversion, time-in-stage, follow-up coverage, response time, win/loss reasons and reconciled revenue where data supports it.
- AI analysis is advisory; deterministic calculations remain authoritative.

D. Action and task engine
- Durable task queue with states: queued, leased, running, waiting_approval, succeeded, retryable_failure, terminal_failure, cancelled.
- Atomic leases, bounded retries with backoff, dead-letter handling, idempotency and recovery after worker restart.
- Tenant fairness, bounded concurrency, per-tenant budgets and rate limits.
- Every action has a typed schema, tenant, actor, policy, approval requirement, idempotency key and audit event.
- L1 reversible internal actions; L2 actions only under explicit customer policy and limits; L3 external/high-impact actions require an unexpired grant and per-action human approval. Unknown actions fail closed.
- Kill switch and entitlement checks immediately before execution, not only when work is queued.
- Do not claim success until the authoritative system confirms the post-condition.

E. Human approvals and communication
- Produce contextual email/message drafts, meeting briefs and proposal drafts using supplied evidence.
- Show recipient, channel, purpose, evidence used, risks and exact proposed content.
- Default to draft-only. No unsolicited or bulk outreach, scraped contacts, deceptive claims, automatic price changes, discounts or commitments.
- Sending must require explicit customer approval and a verified provider integration, suppression/unsubscribe checks, delivery receipt and audit record.
- Clearly distinguish draft-created, approved, submitted, delivered, bounced and failed.

F. Integrations
- Provider-neutral adapter interface with read-only first.
- Prioritise only customer-validated needs. CSV is mandatory; Shopify is optional, not the product boundary.
- For OAuth connectors: least-privilege scopes, encrypted credentials at rest, refresh/revocation, tenant scoping, webhook signature checks, replay protection, pagination, rate-limit handling and sync cursors.
- Do not expose credentials to model prompts or browser code.
- Do not add Gmail/WhatsApp/CRM connectors as fake UI placeholders. If no credentials/provider access exist, show a clear “not connected” state and a useful CSV/manual alternative.

G. Observability and customer control
- Workspace home: business status, current priorities, tasks requiring attention, last successful run, data freshness, agent status and next scheduled run.
- Run history with input summary, reasoning summary, evidence, decisions, actions, approvals, verification and errors.
- Customer audit log, policy controls, autonomy settings, usage/cost visibility, pause/resume, export and deletion.
- Support/request centre and clear escalation path.
- No misleading green “success” indicators for unverified work.

## 3. Architecture and implementation constraints

Inspect current code and docs before proposing changes:
- `_worker.js` — Cloudflare Pages advanced-mode API router/static asset host.
- `engine/sales-agent.js` — deterministic sales analysis.
- `engine/customer-sales.js` — tenant-scoped customer sales review.
- `engine/sales-agent-output.js` — AI output normalisation.
- `engine/pipeline.js` — traced decision/execution pipeline.
- `engine/permissions.js` — L1/L2/L3 permission boundary.
- `engine/memory.js` — typed memory validation.
- `engine/paypal.js` — retired legacy adapter; do not wire it into active routes.
- `workers/sales-agent.js` — separate scheduled customer sales worker.
- `schema/*.sql` — active D1 migrations; `docs/future/0014_workspace_sales_operations.sql` is explicitly reserved and must not be applied without migrating the application.
- `billing.html` — public 30-day plans and PayPal.Me payment-reference intake; `/customers.html` — founder-only manual payment verification and entitlement management; `/customer.html` — same-email, access-code and active-entitlement workspace activation.

Keep Cloudflare Pages + D1 + Workers AI. The scheduled Worker is a separate deployment; Pages deployment does not deploy it. Make this explicit in operator UX and docs.

Before any schema change:
1. Inspect the existing active schema and queries.
2. Write a forward-only migration with indexes, foreign keys and tenant-scoped constraints.
3. Test migration against a disposable D1/local database and a copy/backup plan.
4. Update every read/write path and tests in the same change.
5. Document rollback/recovery; never apply reserved migration 0014 by assumption.

## 4. Website: build a real commercial product experience

The website must sell the product honestly and help a qualified buyer understand, trust, try and purchase it. It must not read like an abstract “business operating systems” consultancy page. The customer should understand in seconds that NODUS actively manages sales operations from their existing pipeline.

Use the existing visual direction as the starting point: dark, elegant, editorial, neutral, restrained gold/stone accents, excellent typography, purposeful motion, compact rounded navigation, responsive layouts. Preserve the official NODUS logo asset and proportions. Do not redraw, recolour, distort or replace it without explicit approval. Avoid purple, generic AI gradients, white backgrounds, generic dashboard templates and excessive decorative copy.

Required public information architecture:
1. Home: specific value proposition, who it serves, what work NODUS does, proof/demo CTA.
2. How it works: the end-to-end operating loop with real product screenshots or a working guided demo.
3. Product: intelligence, sales operations, task execution, approvals, memory, observability and integrations.
4. Live demo / sample workspace: interactive, seeded synthetic data, clearly labelled as demo; allow a visitor to import a small sample CSV or inspect a realistic report without exposing real customer data.
5. Outcomes/use cases: narrow initial buyer, actual workflows and measurable outputs; no invented case studies.
6. Commercial access: publish no fixed public prices, public checkout or payment form. Prospects submit the operating profile at `/contact.html`, then agree scope and terms privately. Payment is made manually through the agreed channel (such as PayPal.Me) and independently verified by the operator outside NODUS. The founder then grants a time-bounded entitlement in `/customers.html`; NODUS creates a unique, single-use 72-hour invitation tied to the approved business email. No shared activation code is used. Explain service scope, fair-use limits and support.
7. Trust: architecture, tenant isolation, permissions, human approval, data handling, retention, export/deletion, incident/support contact. Do not claim certifications or independent audits that do not exist.
8. About/company and contact: credible operating entity information, real contact path and response expectations. No fabricated address, team, logos, customer names or testimonials.
9. Legal: privacy and terms must be reviewed for the actual legal operator and jurisdictions; mark drafts as drafts until reviewed.
10. Sign in / customer workspace / direct commercial enquiry entry points.

Every CTA must work. Enquiry forms must validate, rate-limit, give a real confirmation and persist to the correct backend. Do not use fake buttons, fake counters, fake testimonials, fake customer logos, fake integration badges or fabricated product metrics. All interactive elements need keyboard access, focus states, accessible labels, reduced-motion support and mobile behaviour.

Create a coherent visual system and reusable components. Optimise Core Web Vitals, semantic HTML, metadata, sitemap/robots, structured data where accurate, accessibility and mobile rendering. Avoid large client-side bundles and unnecessary dependencies.

## 5. Customer workspace: required experience

The paid workspace must be a usable product, not merely a login gate:
- First-run setup: business profile, sales process, ICP, timezone, goals and policy.
- Import data: upload CSV, map columns, validate, preview and confirm.
- First value: run analysis and show prioritised findings with evidence and recommended next steps.
- Work queue: filter by priority/status/owner/due date; assign, snooze, complete, approve or reject.
- Drafts and approvals: review complete draft and evidence before approval.
- Agent control: pause, resume, schedule preferences and autonomy boundaries.
- Run history and audit: show exactly what the agent did and what it did not do.
- Workspace settings: members/roles only if correctly implemented; profile, billing, export and deletion.
- Empty states should guide a real next action, not display fake data.

## 6. Billing and commercial onboarding

PayPal.Me is the only required payment rail for the first launch. Commercial access is arranged privately. The public website does not display fixed prices, checkout, a payment form or transaction-reference intake. The customer and operator agree scope, deliverables and terms directly. Payment may be made manually through PayPal.Me and is independently verified by the operator outside NODUS. After confirmation, the founder grants a time-bounded entitlement through the customer operations console. NODUS creates a unique, single-use, 72-hour invitation tied to the approved business email. No shared activation code is used. Expiry and suspension must prevent new authenticated customer requests.

Do not expose secrets in HTML, JS, logs, README or browser network payloads. Payment-account eligibility, legal identity, contracts and payment credentials remain with the authorised account owner. Do not claim automatic payment verification, recurring subscriptions, refunds or provider webhooks.

## 7. Security and reliability acceptance

Add or complete tests for:
- Two-tenant adversarial isolation, including tenant-ID substitution in path, query, body, jobs, memory, audit and exports.
- Authentication, session expiry, password reset, invitation expiry, suspension and entitlement revocation.
- Prompt injection in CRM notes, imported CSV fields, emails and uploaded text; untrusted content must never override system policy.
- Unknown action types, expired/revoked approvals, kill switch, concurrent actions and spend/rate limits.
- Duplicate cron invocations, lease expiry, worker restart, partial batch failure, retries, dead letters and tenant fairness.
- Idempotent imports, tasks, webhooks and external actions.
- Malformed/oversized CSVs, formula injection on export, encoding, duplicate rows and timezone/currency edge cases.
- Secrets redaction, XSS, CSRF where applicable, SSRF, request size limits, abuse/rate limiting and secure headers.
- Backup/restore, export/deletion, monitoring, alerts and operational runbooks.
- End-to-end customer journey from enquiry/demo through plan selection, PayPal.Me reference submission, founder verification, 30-day entitlement, same-email/code activation, workspace setup, CSV import, agent analysis, verified internal task completion and support.

## 8. Definition of done

Do not say “finished” until all applicable items are demonstrated:

- [ ] Website is live on the intended Cloudflare Pages project and correct commit is verified.
- [ ] Every public route and CTA works on desktop and mobile.
- [ ] Demo uses synthetic data and is interactive, honest and useful.
- [ ] Customer onboarding and workspace setup pass end to end.
- [ ] CSV import and first sales analysis pass with real test fixtures.
- [ ] Scheduled Worker is deployed separately, Cron trigger is active and logs show successful tenant runs.
- [ ] Durable job semantics, retries and tenant fairness are implemented and tested.
- [ ] Tenant isolation and permission boundary tests pass.
- [ ] Every external action is approval-gated, idempotent and provider-verified; if not implemented, it is clearly labelled unavailable.
- [ ] Valid PayPal.Me URL configured; manual reference submission, founder verification, entitlement creation, same-email activation and 30-day expiry pass with a controlled payment.
- [ ] Privacy/terms and support ownership are reviewed by the authorised operator.
- [ ] Backup/restore, monitoring and incident procedures are verified.
- [ ] `npm run check`, `npm test`, `npm run build` pass; include test output and commit SHA.
- [ ] No secrets, fabricated claims, dead buttons, fake integrations or unsupported autonomy claims remain.

## 9. Required execution sequence and deliverables

**Do not return only a plan.** Execute in the repository.

1. Audit repository, current deployment assumptions, product claims, existing tests and launch gates. Return a short evidence-backed gap list.
2. Produce competitor benchmark and product positioning memo with sources.
3. Agree a narrow initial customer workflow and keep scope tied to that workflow.
4. Implement the website and demo, then connect every CTA to real backend behaviour.
5. Implement customer workspace and missing engine/ecosystem functions without breaking existing agent contracts.
6. Add migrations only where needed and test them safely.
7. Add automated tests, run all checks, fix failures and inspect the actual diff.
8. Deploy only to the intended Cloudflare preview/staging environment if credentials and explicit permission exist. Otherwise prepare exact deploy instructions and identify the missing credential/action; do not claim deployment.
9. Verify production only with read-only checks unless explicit deployment permission has been granted.
10. Update README, architecture, runbook, launch gates and product copy to reflect actual capabilities—not aspirations.

### Final report format

Return:
- exact commit SHA(s) and changed files;
- benchmark sources and the strategic decisions they support;
- capabilities implemented, each linked to code and test evidence;
- commands run and pass/fail output;
- live URLs and deployed commit only if verified;
- external services/configuration still missing;
- known limitations and risk register;
- precise actions required from the authorised account owner;
- a go/no-go recommendation for accepting the first paying customer.

**Priority:** a narrow, reliable sales-operations product that produces a measurable customer outcome beats a huge collection of disconnected features. Do not optimise for “better than everyone” claims. Build a product whose behaviour can be demonstrated, measured and trusted.
