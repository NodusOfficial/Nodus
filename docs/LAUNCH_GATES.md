# NODUS launch gates

**Status date:** 11 December 2026  
**Production target:** Cloudflare Pages, Workers, D1 and Workers AI  
**Public origin:** https://nodus-official.pages.dev

A launch is complete only when a real customer can safely onboard, receive the promised sales-operations service, understand its limits and obtain support. Repository code and a green CI run are not proof of a live customer outcome.

## Gate 1 — Public presence

- [x] Cloudflare Pages project connected to `NodusOfficial/Nodus`, production branch `main`.
- [x] Rebuilt company homepage covering platform disciplines, agent, governance, commercial engagement and implementation status.
- [x] Complete public system overview at `/system.html`, linked from homepage and sitemap.
- [x] Interactive sample workspace preview, clearly labelled illustrative and non-operational.
- [x] Daily CI schedule and six-hour production route/readiness monitor.
- [x] Responsive brand system, inbound commercial enquiry and free aggregate pipeline assessment.
- [x] Public pricing tiers and online payment journey removed.
- [ ] Confirm lead enquiries persist in production and reach the authorised operator; production database currently contains zero enquiries.
- [ ] Complete mobile, keyboard accessibility, performance and legal review.
- [ ] Configure a custom domain when approved.

## Gate 2 — Founder operations

- [x] Founder pipeline, business memory, lead intake and task management.
- [x] Deterministic 12-stage engine, permission evaluation, approvals and audit records.
- [x] CSV import, deterministic profiling and AI-assisted sales review.
- [ ] Verify rate limits, retention, consent and founder console access in production.

## Gate 3 — Client access and sales agent

- [x] Customer identity, password recovery, workspace lifecycle, export and deletion foundations.
- [x] Tenant-scoped customer sales APIs and workspace-isolated CRM.
- [x] Code-based activation endpoint; code is validated server-side from `NODUS_ACCESS_CODE`.
- [x] Customer portal supports code activation and existing-account sign-in.
- [x] Scheduled sales Worker deployed in Cloudflare with D1 and Workers AI bindings; Cloudflare reports an active `*/15 * * * *` Cron Trigger.
- [x] Deterministic evidence scoring and persisted internal follow-up tasks.
- [x] Read-after-write verification for scheduled task creation; mismatches fail the run.
- [x] Production health confirms the server-side client activation secret is configured; only a boolean is exposed.
- [ ] Test valid code, invalid code, rate limiting, duplicate account and account suspension in production.
- [ ] Run adversarial two-tenant isolation and independent security review.
- [ ] Verify a scheduled invocation and persisted run report against a real entitled paid workspace; none exists yet.
- [ ] Establish support ownership, backups, recovery and incident response.

**Current agent boundary:** The agent reviews authorised customer sales records, produces evidence-linked priorities and can create internal follow-up tasks. It verifies persisted internal writes. AI output is advisory. It does not send external communications, write to third-party CRMs, close deals or guarantee revenue. Those capabilities require separate integrations, permissions, acceptance tests and customer approval.

## Gate 4 — Commercial operations

- [x] Direct engagement model: clients contact NODUS to agree scope and payment with the operator.
- [x] Private access code supplied only after payment is independently confirmed.
- [x] No fixed public payment tiers, checkout, PayPal API, transaction-reference collection or automated subscription.
- [ ] Configure and test the production activation secret.
- [ ] Confirm the operator's payment-verification and code-distribution procedure.
- [ ] Confirm written scope, service terms, privacy and support commitments before accepting a client.

The shared access code is a bearer credential. It must not be published or placed in frontend source. It does not itself prove payment. Use controlled distribution and rotate it if exposed. Individual access can be suspended by the operator.

## Gate 5 — Commercial proof

**Current production evidence (11 December 2026):** the live health response reports a controlled preview, not production acceptance. Cloudflare confirms the Pages deployment succeeded and the `nodus-sales-agent` Worker has D1/AI bindings plus an active 15-minute Cron. The production database currently has zero inbound leads, zero customer workspaces, zero customer accounts and zero customer agent runs. Therefore the scheduled Worker has no entitled customer workspace to process. No revenue or customer outcome is established.

- [ ] First qualified business buyer and validated problem.
- [ ] First paid engagement accepted under clear written terms.
- [ ] First customer workspace activated.
- [ ] First real pipeline dataset processed with evidence-linked findings.
- [ ] Internal tasks verified and customer review completed.
- [ ] Customer outcome, delivery cost and renewal decision recorded.
- [ ] Repeatable acquisition and delivery capacity established.

## Release rule

Do not describe NODUS as fully autonomous, production-accepted or revenue-generating until the corresponding evidence exists. The website is a company and product overview, not proof that every described platform module is deployed. A working code gate is not proof of payment, and a successful analysis run is not proof of revenue improvement.
