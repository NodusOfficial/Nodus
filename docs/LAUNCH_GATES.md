# NODUS launch gates

**Status date:** 15 December 2026  
**Production target:** Cloudflare Pages, Workers, D1 and Workers AI  
**Public origin:** https://nodus-official.pages.dev

## Current release definition

NODUS is a Revenue Operations Intelligence System for pipeline integrity, evidence-backed operational review and internal task tracking for one authorised workspace operator.

The current release:
- Reads workspace-scoped sales records and customer-entered activity.
- Detects overdue follow-ups, missing next steps, incomplete fields and gaps in recorded customer activity.
- Uses deterministic rules for operational priorities; those scores are not close probabilities.
- Provides optional AI interpretation through evidence-selected internal workstreams; Central Intelligence remains the authority for the canonical state and priorities.
- Selects pipeline diagnostics, opportunity strategy, customer continuity and revenue review only when the corresponding workspace evidence exists.
- Validates work-product citations against actual fields in the authenticated workspace before saving.
- Creates and tracks internal tasks for the authorised operator.
- Provides a browser-local CSV assessment that does not upload the file.

The current release does **not** predict buyer intent, guarantee revenue, generate or send customer-facing messages, negotiate, close deals, assign tasks to employees, notify employees, or integrate with external CRMs/calendars. It does not collect or verify payment.

A launch is complete only when a real customer can safely onboard, receive the promised service, understand its limits and obtain support. Repository code and a green CI run are not proof of a live customer outcome.

## Gate 1 — Public presence

- [x] Cloudflare Pages project connected to NodusOfficial/Nodus, production branch main.
- [x] Public company and product site deployed.
- [x] Interactive product preview clearly labelled illustrative and non-operational.
- [x] Public live NODUS operating demonstration uses fixed synthetic data, evidence-selected workstreams, source-field validation, per-network throttling and a shared global AI usage budget.
- [x] Browser-local CSV pipeline assessment; the CSV remains in the browser.
- [x] Public pages explain that customer-facing message generation, employee assignment and revenue guarantees are not part of the current release.
- [x] Public access page explains direct engagement; no fixed public prices or checkout.
- [ ] Confirm inbound enquiries are genuine, handled by the authorised operator and distinguishable from testing.
- [ ] Complete mobile, keyboard accessibility, performance and legal review.
- [ ] Configure a custom domain when approved.

## Gate 2 — Core product

- [x] Tenant-scoped customer identity and workspace foundations.
- [x] Business Memory profile and customer-entered activity history.
- [x] Deterministic pipeline review, operational priorities and internal task creation.
- [x] AI-assisted advisory analysis with known-workspace lead-ID filtering.
- [x] Customer-facing message drafts suppressed in deterministic and AI-assisted workflows.
- [x] Unknown and administrative activity types do not reset customer-contact recency.
- [x] Historical conversion calculations are labelled as historical baselines, not revenue forecasts or promises.
- [x] Tenant-scoped revenue outcome ledger with idempotent writes and explicit operator-recorded verification status.
- [x] Customer data export includes business profile, sales records, activities, tasks, agent reports, outcomes, settings and lifecycle events.
- [x] Customer-facing commercial outcome capture and history are wired to the tenant-scoped outcome API; writes are idempotent and explicitly operator-recorded.
- [x] One Central Intelligence controller selects evidence-relevant internal workstreams; no fixed bundle runs and no workstream can override deterministic priorities.
- [x] Workstream outputs are source-field validated and persisted as reviewable business assets.
- [x] Customer continuity produces internal contact-readiness and meeting briefs only; customer-facing follow-up drafts are not generated.
- [x] Operating-cycle jobs, per-workstream execution traces and deliverables are stored under the authenticated workspace; assets can be accepted or rejected by the operator.
- [x] Empty or incomplete pipeline input returns an explicit insufficient-data state; no work product is fabricated.
- [x] Public and customer workbenches invoke the same evidence-selected operating-cycle engine; the legacy specialist route remains only as a compatibility alias.
- [ ] Exercise the live NODUS operating cycle against synthetic tenant data and verify selected workstreams, skipped-workstream reasons and useful source-linked deliverables.
- [ ] Complete adversarial two-tenant testing for operating-cycle job, trace and asset endpoints.
- [x] Scheduled task lifecycle automation refreshes active NODUS tasks, resolves obsolete NODUS-generated tasks only against complete input windows, and reopens only tasks NODUS previously auto-resolved when the condition returns.
- [x] Business Memory profile is loaded by both interactive and scheduled Central Intelligence reviews and included in the tenant-scoped Business Twin context graph.
- [x] Customer workspace exposes a history of NODUS automatic task resolutions; account exports include the resolution timestamp and reason.
- [x] Automatic task resolution records timestamp and reason; D1 read-after-write verification is required before a scheduled run is marked complete.
- [x] SQLite-backed Worker integration test covers invitation activation/replay, login, password reset/session revocation, two-tenant isolation, outcome idempotency/conflict handling, suspension/reactivation, export and account deletion.
- [ ] Run the equivalent customer lifecycle acceptance against a synthetic workspace in the deployed Cloudflare environment after founder authentication is configured.
- [ ] Verify task creation, idempotency, read-after-write checks and failure recovery in the deployed environment.

## Gate 3 — Founder operations and customer access

- [x] Founder console and one-time, email-bound, 72-hour customer invitations are implemented.
- [x] Time-bounded entitlements and workspace lifecycle foundations are implemented.
- [x] Customer export, password-recovery and operator-managed deletion foundations are present. Account deletion also purges invitation rows while retaining a non-PII lifecycle audit event and billing records.
- [x] Configure NODUS_ADMIN_TOKEN in Cloudflare Pages Production secrets.
- [ ] Verify founder authentication, unauthorised-request denial, entitlement grants and invitation expiry/replay behaviour.
- [ ] Verify customer password recovery, account suspension, export and deletion in production.

**Live status (15 December 2026):** `/api/health` returns HTTP 200 with `status: controlled-preview` and `founderTokenConfigured: true`. Latest production Pages deployment `b61f7499-18fb-42df-90af-f5afac9c73dd` is live on commit `55a053a163f95d402c7bf0498b439d9c3039f26d`. The latest GitHub checks (run 2177) and production monitor (run 542) completed successfully; public routes and health were checked against the exact deployment. Founder authentication configuration, sales operations, agent planning, password recovery, customer data deletion, direct customer engagement, supervised internal execution and the unified engine are detected as configured. This is not proof that founder login, customer lifecycle actions, tenant isolation or live agent execution have passed deployed acceptance. The local SQLite integration suite covers synthetic invitation, lifecycle and tenant-isolation cases; equivalent deployed acceptance remains open. External actions, commerce integrations, payment collection and payment verification remain disabled. Do not onboard customer data until the remaining security and lifecycle gates pass.

## Gate 4 — Scheduled sales agent

- [x] The nodus-sales-agent Worker exists in Cloudflare with a 15-minute Cron Trigger, D1 binding and optional Workers AI binding.
- [x] The scheduled Worker has separate source and deployment configuration.
- [x] Deploy the integrated Central Intelligence module and all specialist dependencies to the scheduled Worker (14 December 2026; deployment ID `dbb1cef88f1643e49370486da41cc811`; version tag `995c725817384476bdd230c98ffda5c7`).
- [x] The deployment workflow now fails closed if its credential is missing; source validation is not treated as deployment.
- [x] Deploy the scheduled Worker directly through the authorised Cloudflare API connection from the current `main` source (14 December 2026; Worker deployment ID `f9181bedc25b4f209b22ce1be6d20ba6`).
- [x] Verify the Worker entry point, D1 binding, Workers AI binding and retained 15-minute Cron Trigger after deployment.
- [ ] Configure CLOUDFLARE_API_TOKEN in GitHub Actions secrets to restore automated deployment on future source changes. This is an automation requirement, not a blocker to the already-deployed Worker revision.
- [x] Apply D1 migration `0019_customer_sales_task_automation.sql` to production (14 December 2026).
- [x] Apply D1 migration `0020_specialist_agent_runtime.sql` to production for tenant-scoped operating-cycle jobs, traces and work products.
- [x] Deploy Worker version `dee2ac91-7bc3-4309-aa66-b05f82fbed65` with the automated task lifecycle (14 December 2026); D1 and Workers AI bindings retained, Cron Trigger remains `*/15 * * * *`, persistent logs/traces enabled.
- [x] Main-branch CI and production route/health monitor passed after merge of PR #46.
- [ ] Verify at least one successful invocation against a synthetic entitled test workspace.
- [ ] Confirm a persisted run report and internal task write, then verify the read-after-write result.

**Live status (14 December 2026):** The Worker was uploaded directly through the authorised Cloudflare connection from the 11 source modules fetched from `main` after PR #46 merged at commit `11c0ffb0734d961254dc5020097a220a52fa025e`. Cloudflare accepted deployment `dee2ac917bc34309aa66b05f82fbed65`; the subsequent Business Memory integration is deployed as version `2b38b159-c811-4aa4-840a-4a61cc4ce5d7` (deployment `ed9024a7-80e5-4d1f-8bc9-a555c635adf8`). the `LEADS_DB` and `AI` bindings remain attached, Cron Trigger remains `*/15 * * * *`, and persistent logs/traces are enabled. Production D1 includes migration `0019_customer_sales_task_automation.sql`. Main-branch CI and the production monitor passed. No entitled customer workspace exists in production, so a live tenant run and task persistence have not yet been demonstrated. Business Memory is now passed into both interactive and scheduled reviews and represented in the Central Intelligence output. The GitHub Actions deployment workflow correctly fails closed because `CLOUDFLARE_API_TOKEN` is not configured; the deployed Worker is live, but future automated deployments still require that repository secret.

## Gate 5 — Data protection and operational controls

- [x] Workspace-scoped data model and server-side session-to-workspace resolution.
- [x] D1-backed rate-limit foundations and audit records.
- [x] Customer JSON export and operator-managed account lifecycle foundations.
- [x] External communications and consequential external actions remain disabled.
- [ ] Adversarial two-tenant isolation testing in the deployed environment.
- [ ] Independent security review and penetration testing.
- [ ] Verified D1 backup restoration and documented recovery objectives.
- [ ] Formal data retention, deletion verification across backups and data-processing procedures.
- [ ] Incident ownership, monitoring, alerting and response exercises.
- [ ] Legal review of privacy notice, terms, customer agreement and processor arrangements.

## Gate 6 — Commercial operations

- [x] Commercial terms are agreed directly; public fixed pricing and self-service checkout are disabled.
- [x] The website does not collect or verify payment.
- [x] The operator grants an entitlement and creates a one-time invitation only after independently confirming the agreed arrangement.
- [ ] Confirm written scope, privacy and support commitments before accepting a customer.
- [ ] Verify the first real commercial engagement and activate its customer workspace.
- [ ] Confirm expiry and renewal handling against a real customer account.

Payment, contracts and customer commitments must be handled by the authorised adult/operator. The invitation is an access mechanism, not proof of payment. Never grant access from an unverified payment claim or transaction reference alone.

## Gate 7 — Commercial proof

At the production D1 audit on 15 December 2026, aggregate counts were zero for customer accounts, customer workspaces, customer entitlements, customer agent jobs, customer sales leads, customer sales activities and customer sales tasks. No customer workspace or customer agent run has been established; no paid customer outcome or revenue improvement is established.

- [ ] First qualified business buyer and validated problem.
- [ ] First paid engagement accepted under clear written terms.
- [ ] First customer workspace activated.
- [ ] First real pipeline dataset processed with evidence-linked findings.
- [ ] Internal tasks verified and customer review completed.
- [ ] Customer outcome, delivery cost and renewal decision recorded.
- [ ] Repeatable acquisition and delivery capacity established.

## Release rule

Do not describe NODUS as fully autonomous, production-accepted or revenue-generating until the corresponding evidence exists. Do not onboard real customer data until founder authentication, scheduled Worker deployment, data-lifecycle checks, tenant-isolation tests and operational support controls have passed. A successful analysis run is not proof of revenue improvement.

## Commitment-led product foundation (15 December 2026)

- [x] Add tenant-scoped commitment, evidence and governed-action schema in migration `0021_commitment_ledger.sql`.
- [x] Add deterministic commitment validation, state transitions, evidence normalization and risk assessment in `engine/commitments.js`.
- [x] Add unit tests for required fields, state transitions, completion outcomes, evidence-backed verification, contradictions and risk assessment.
- [x] Document the commitment ledger contract in `docs/COMMITMENT_LEDGER.md`.
- [ ] Apply migration 0021 to a test database and production D1; verify schema and indexes.
- [ ] Expose authenticated tenant-scoped commitment APIs and connect them to the customer workspace.
- [ ] Build the Reality / Execution / Intelligence experience around commitments.
- [ ] Integrate opportunity, customer, risk, verification and execution specialists with the ledger.
- [ ] Complete deployed tenant-isolation, lifecycle and execution acceptance before onboarding real customer data.

**Boundary:** The commitment engine is a source-level domain foundation, not yet a customer-visible or production-accepted feature. It does not connect external signal sources or perform external actions.


## Product directive and commercial acceptance (15 December 2026)

The product contract is now defined in [PRODUCT_DIRECTIVE.md](PRODUCT_DIRECTIVE.md). The commitment is the canonical operating object; the workspace must organize Reality, Execution and Intelligence around it. Every shipped feature must identify, capture, verify, prioritize, advance or complete a consequential commitment.

- [x] Freeze the commitment-led product definition and customer promise.
- [x] Define the five customer questions the command center must answer within 30 seconds.
- [x] Define evidence provenance, contradiction handling and the separation between completion and verification.
- [x] Specify metric definitions and prohibit fabricated or ungrounded values.
- [ ] Implement the authenticated commitment ledger API and durable D1 persistence.
- [ ] Build the customer command center as the default authenticated experience; no empty chat or generic metric dashboard.
- [ ] Implement documented impact-aware priority scoring and publish score explanations.
- [ ] Connect existing sales opportunities, tasks and outcome records to commitments with explicit relationships.
- [ ] Implement the Commitment Map, Revenue Memory, Execution Queue, Risk Register and Outcome Ledger as live customer assets.
- [ ] Complete production synthetic-customer acceptance, adversarial tenant isolation and lifecycle tests.
- [ ] Validate the first paid pilot against baseline and post-deployment commitment follow-through metrics.

**Commercial boundary:** The first sellable vertical remains revenue-related commitments and sales follow-through. Broader email, CRM, meeting, calendar, project, service, invoice and contractual capture must not be advertised as live until the relevant source integrations and end-to-end tests exist. Revenue Protected and other derived metrics must not be shown until their definitions, data provenance and attribution rules are implemented.


## Current implementation status — 16 December 2026

This section supersedes earlier unchecked source-level foundations where the implementation has since advanced. It does not override the live release blockers above.

### Reality intake and visitor-to-workspace handoff
- [x] Visitor can submit a business description before signup and receive five structured provisional views: Reality, Commitment, Revenue, Risk and Execution.
- [x] Every extracted item must carry an exact contiguous source quote from the submitted description. Factual fields must also appear exactly within that quote.
- [x] Unsupported claims are rejected; missing information is surfaced; contradictions are explicitly marked not checked.
- [x] The original description is not persisted. Only the visitor-approved structured assets and quoted excerpts are transferred in same-browser session storage.
- [x] The user explicitly opts in before transfer; the import is restricted to the newly created workspace and is idempotent.
- [x] Imported assets and commitments are marked provisional and unverified. No inferred deadline, revenue value, owner or business outcome is treated as verified.
- [x] The import RPC is SECURITY INVOKER, editor-gated, bounded and protected against replay.
- [ ] Live browser acceptance of the full visitor → email link → new workspace → asset import journey on the deployed preview.
- [ ] Authenticated two-tenant adversarial test with separate sessions.

### Persistent learning and correction
- [x] Recommendation dispositions and scored outcomes are stored separately.
- [x] Prediction accuracy is computed once per recommendation, segmented by finding type, worker, customer and industry.
- [x] Monthly calibration runs on a scheduled job; it requires at least five scored observations per segment and applies bounded adjustments only to future predictions.
- [x] Future priority scoring uses the latest disposition and latest scored prediction per recommendation, not repeated clicks. It requires five distinct recommendations and applies a bounded adjustment of up to eight points.
- [x] Asset usage, user feedback and observed outcome-improvement signals are stored. Asset scoring uses the specified 40/40/20 weighting and remains unscored when outcome evidence or user feedback is missing.
- [x] A rollback-only database exercise verified the five-observation threshold, deduplication of repeated feedback, and a bounded priority adjustment. All fixture rows were rolled back.
- [ ] Automatic asset-generation pattern replication/redesign. Current scores emit a learning signal; they do not yet rewrite or replicate generation strategies.
- [ ] Validate prediction accuracy and calibration with real customer outcomes. Current history has no scored predictions.

### Briefings
- [x] Daily and weekly briefing structures are persisted and tenant-scoped.
- [x] Daily briefings report changes, improvements, deterioration, attention and emerging opportunities.
- [x] Weekly briefings report outcomes, missed deadlines, newly elevated risks, verified value and proposed operational changes.
- [x] Only verified outcomes contribute to verified-value totals; missing records are not interpreted as proof that no activity occurred.
- [x] Daily briefing schedule and monthly calibration schedule are registered in pg_cron.
- [ ] Verify a complete weekly briefing after the next scheduled weekly run and inspect source-linked content with a real tenant dataset.

### Security and deployment status
- [x] The public calibration RPC is no longer executable by anon/authenticated API roles; only service_role can call it. The scheduled monthly job uses the private entry point.
- [x] Supabase security advisor no longer reports an authenticated SECURITY DEFINER RPC for calibration.
- [ ] Enable Supabase leaked-password protection in Auth settings.
- [ ] Complete OAuth/recovery configuration and end-to-end authentication testing.
- [ ] Complete deployed two-tenant isolation and account lifecycle acceptance.
- [ ] Complete external-source integrations (email, meetings, documents and CRM). These are not currently connected and must not be marketed as live.
- [ ] Complete legal, privacy, backup-restore and incident-response reviews.

**Current database evidence:** the connected Supabase project has one auth user and one organization, but zero organization memberships, zero operational assets, six existing recommendations and zero scored predictions. A daily briefing exists. This is not a customer workspace and does not establish customer outcomes.

**Release rule remains unchanged:** the preview is not production. No customer data should be onboarded until authentication, tenant isolation, account lifecycle and operational controls pass. No commercial or revenue improvement claim is supported yet.
