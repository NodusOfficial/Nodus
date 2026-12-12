# NODUS launch gates

**Status date:** 12 December 2026  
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
- [x] Public access page explains direct engagement; no fixed public prices or checkout.
- [ ] Confirm the single stored inbound enquiry is genuine, handled by the authorised operator and followed up; keep testing enquiries distinguishable from qualified prospects.
- [ ] Complete mobile, keyboard accessibility, performance and legal review.
- [ ] Configure a custom domain when approved.

## Gate 2 — Founder operations

- [x] Founder pipeline, business memory, lead intake and task management.
- [x] Deterministic 12-stage engine, permission evaluation, approvals and audit records.
- [x] CSV import, deterministic profiling and AI-assisted sales review.
- [ ] Verify rate limits, retention, consent and founder console access in production.

## Gate 3 — Client access and sales agent

- [x] Customer identity, password recovery, workspace lifecycle, export and deletion foundations.
- [x] Tenant-scoped customer sales APIs and workspace-isolated revenue operations workspace.
- [x] Customer activation uses a unique, single-use, 72-hour invitation tied to a founder-enabled entitlement and exact business email; no shared activation secret is required.
- [x] Founder console can grant a time-bounded entitlement after confirming the commercial arrangement.
- [x] Customer portal supports direct-engagement activation and existing-account sign-in.
- [x] Scheduled sales Worker deployed in Cloudflare with D1 and Workers AI bindings; Cloudflare reports an active `*/15 * * * *` Cron Trigger.
- [x] Deterministic evidence scoring, explainable priorities and persisted internal follow-up tasks.
- [x] Customer onboarding explains CSV import, prioritisation, activity capture and outcome tracking.
- [x] Revenue review reports open pipeline and recorded outcomes; a historical win-rate weighted baseline with a 95% Wilson conversion-rate interval appears only after 20 closed outcomes (minimum 5 wins and 5 losses), otherwise the forecast is withheld.
- [x] Read-after-write verification for scheduled task creation; mismatches fail the run.
- [x] Customer Business Memory profile is provisioned with each new workspace and updated through a tenant-authenticated onboarding form.
- [ ] Test valid/expired/replayed invitations, rate limiting, duplicate account and account suspension in production.
- [ ] Run adversarial two-tenant isolation and independent security review.
- [ ] Verify a scheduled invocation and persisted run report against a real entitled paid workspace; none exists yet.
- [ ] Establish support ownership, backups, recovery and incident response.

**Current agent boundary:** The agent reviews authorised customer sales records, produces evidence-linked priorities and can create internal follow-up tasks. It verifies persisted internal writes. AI output is advisory. It does not send external communications, write to third-party CRMs, close deals or guarantee revenue. Those capabilities require separate integrations, permissions, acceptance tests and customer approval.

## Gate 4 — Commercial operations

- [x] Commercial terms are agreed directly with each customer; public fixed pricing and self-service checkout are disabled.
- [x] Founder-only access provisioning creates a time-bounded entitlement for the agreed customer email.
- [x] Activation requires the enabled email and private code; the founder shares the customer portal link and code after confirming the arrangement.
- [ ] Verify the first real commercial engagement and activate its customer workspace.
- [ ] Confirm expiry and renewal handling against a real customer account.
- [ ] Confirm written scope, service terms, privacy and support commitments before accepting a client.

Payment is arranged directly between NODUS and the customer; the website does not collect or verify payment. The founder must confirm the commercial arrangement before granting an entitlement. The private access code is an activation control, not proof of payment. Never publish it or place it in frontend source. Individual access can be suspended by the operator.

## Gate 5 — Commercial proof

**Current production evidence (12 December 2026):** the live health response reports a controlled preview, not production acceptance. Cloudflare confirms the Pages project is connected to the intended repository and the `nodus-sales-agent` Worker exists. The production D1 database contains one inbound enquiry but zero payment submissions, entitlements, customer accounts, customer workspaces, customer opportunity records or customer agent runs. Therefore the scheduled Worker has no entitled customer workspace to process. No revenue or customer outcome is established.

- [ ] First qualified business buyer and validated problem.
- [ ] First paid engagement accepted under clear written terms.
- [ ] First customer workspace activated.
- [ ] First real pipeline dataset processed with evidence-linked findings.
- [ ] Internal tasks verified and customer review completed.
- [ ] Customer outcome, delivery cost and renewal decision recorded.
- [ ] Repeatable acquisition and delivery capacity established.

## Release rule

Do not describe NODUS as fully autonomous, production-accepted or revenue-generating until the corresponding evidence exists. The website is a company and product overview, not proof that every described platform module is deployed. A working code gate is not proof of payment or customer value; commercial terms are confirmed directly, and a successful analysis run is not proof of revenue improvement.
