# Vishn AI Supervised Sales Operations — Runtime Contract

## Product contract

The Vishn AI sales agent is a bounded, scheduled sales-operations worker designed to process one authenticated customer workspace at a time. It is not a chatbot, a founder-only assistant, a dashboard, or an unbounded browser agent. It maintains a workspace-scoped internal task queue and refreshes sales-operations analysis across scheduled runs. It does not assign tasks to individual employees or execute external actions.

## Current implementation boundary

- `engine/sales-agent.js` is the deterministic sales-analysis core. It detects overdue follow-ups, opportunities with no recent recorded customer interaction and missing next steps; ranks operational review items; and emits evidence-backed, idempotent internal-task proposals.
- `engine/pipeline.js` is the traced decision/execution pipeline.
- `engine/permissions.js` is the fail-closed L1/L2/L3 policy boundary.
- `engine/memory.js` validates typed business memory and prevents unsupported AI facts.
- The current Worker health response explicitly reports `autonomousExecution: false`, `externalActions: false`, and `commerceIntegrations: false`.
- `workers/sales-agent.js` is deployed as a separate Cloudflare Worker with a 15-minute Cron Trigger. It selects active, entitled customer workspaces, loads only workspace-scoped leads and activities, creates idempotent internal follow-up tasks, and persists each run report. Workers AI output is advisory; deterministic priorities remain authoritative.
- The customer sales workspace supports tenant-scoped, customer-entered interaction records for calls, emails, meetings, messages, demos and replies. The API validates that the lead belongs to the authenticated workspace, stores the interaction in `customer_sales_activities`, and updates `last_contacted_at`. These are user-entered records, not provider-verified delivery receipts. The current workspace supports one authorised operator; employee identities, individual task assignment, notifications and team-level permissions are not implemented.
- This is scheduled sales analysis and internal task generation, not autonomous prospect outreach or deal closing. External email, WhatsApp, calendar and CRM write actions are not connected. The runtime must not be described as a fully autonomous sales manager until connector, approval, delivery-receipt and tenant-isolation acceptance gates pass.

## Implemented specialist orchestration layer (14 December 2026)

The customer sales workspace now exposes a separate specialist-team run at `POST /api/customer/sales/agent/orchestrate`. The public `/api/demo/specialists` endpoint exposes the same bounded team against fixed synthetic data only, with per-network hourly throttling and a global daily request budget. It accepts no customer records. Both are distinct from the deterministic scheduled task generator.

- **Central orchestrator:** loads the authenticated workspace's opportunities, activity, outcomes and business profile; computes the deterministic review; dispatches four bounded specialists in parallel; persists the job, per-agent trace and validated deliverables.
- **Pipeline Diagnostics:** produces evidence-linked exception reports and data-quality checklists.
- **Opportunity Strategy:** produces opportunity-specific internal action briefs.
- **Sales Enablement:** produces editable follow-up drafts or meeting briefs only where the supplied records support them. Drafts require operator review and are never sent.
- **Revenue Review:** produces an executive revenue-operations memo using deterministic metrics and recorded outcome provenance.
- **Supervisor:** validates the specialist asset type, known opportunity IDs and allowed source-field references; drops unreferenced output; records partial or total specialist failure without claiming success.
- **Durability:** migration `0020_specialist_agent_runtime.sql` stores tenant-scoped jobs, agent steps and reviewable assets. The customer can accept or reject a draft asset. The assets API rechecks workspace scope.
- **Authority:** the specialist team creates deliverables, not external side effects. It does not send messages, change CRM records, alter commercial terms or autonomously complete customer work.

The runtime is not considered operationally accepted until the production AI calls, saved assets, two-tenant access boundaries, failure paths and customer UI are exercised against synthetic workspaces in the deployed environment.

## Runtime architecture to complete

1. **Tenant identity:** derive `tenant_id` only from the authenticated server-side session. Never accept a tenant/workspace ID from a request body as authority. Every read, write, job, memory record, connector credential and audit event must be scoped by tenant.
2. **Durable scheduler:** Cloudflare Cron triggers a bounded dispatcher. The dispatcher claims due tenant jobs with an atomic lease/compare-and-set, records lease owner and expiry, and safely recovers expired leases. It must not rely on a request remaining open.
3. **Job state machine:** `queued → leased → running → succeeded | waiting_approval | retryable_failure | terminal_failure | cancelled`. Persist attempt count, next_attempt_at, lease expiry, error class, idempotency key, run ID and timestamps. Use bounded exponential backoff with jitter; cap attempts and dead-letter terminal failures.
4. **Tenant fairness:** process a bounded number of tenants/jobs per invocation. Use per-tenant concurrency and daily action budgets. One tenant's backlog must not starve another.
5. **Sales ingestion:** support manual CSV import and authenticated connector sync. Normalize leads, contacts, accounts, opportunities, stages, activities, owners, currencies and timestamps. Preserve source IDs and source timestamps. Deduplicate by tenant + connector + external ID. Never silently overwrite newer records with stale sync data.
6. **Decision loop:** load tenant policies and relevant business memory; calculate deterministic pipeline health; call the model only for bounded interpretation; customer-facing message generation is disabled; validate model output against a strict schema; attach evidence references; reject unsupported values, fabricated facts and cross-tenant references.
7. **Action boundary:** L1 may perform explicitly allowlisted, reversible internal actions. L2 requires a customer-configured policy and limits. L3 requires a specific, unexpired grant and a per-action human approval. Unknown action types default to L3. Kill switch, spend limits, rate limits and entitlement checks apply before every execution.
8. **Connectors:** implement provider adapters behind a common interface for CRM read/write, email and calendar. Start with read-only sync. Store OAuth tokens encrypted at rest, request least-privilege scopes, support revocation and refresh, and never expose credentials to model context or browser code.
9. **Communications:** customer-facing message generation and outbound sending are disabled in the current release. Vishn AI creates internal action briefs and tasks only. A user-entered activity is not proof of provider-delivered communication. Any future messaging integration requires provider-verified delivery receipts, tenant consent and suppression state, least-privilege scopes, explicit customer policy, per-message human approval and provider-specific compliance acceptance.
10. **Verification:** after every action, fetch the provider's authoritative state and verify the expected post-condition. A model response, HTTP 2xx, queued job or local DB write alone is not proof that the business outcome occurred. Record provider IDs and verification evidence.
11. **Memory:** separate verified facts, assumptions, forecasts and recommendations. Store provenance, confidence, validity horizon and supersession links. Never convert model-generated text into verified fact without deterministic/source verification.
12. **Observability:** tenant-scoped run history, traces, queue depth, latency, retries, connector health, action outcomes, approval latency, cost and alerting. Redact PII and secrets from logs. Include a tenant-visible audit trail and export/deletion controls.

## Potential future scope — not current product promises

The following capabilities are possible extensions, not implemented claims. Do not market or sell them as available until the corresponding code, integrations and acceptance tests exist.

- Lead intake, deduplication and enrichment from customer-authorised sources.
- Qualification against customer-defined ICP, need, authority, timing and fit criteria. Explain missing evidence; do not invent qualification scores.
- Pipeline hygiene: missing owners, missing next steps, stale opportunities, overdue tasks, stage inconsistencies and duplicate records.
- Follow-up planning based on actual conversation history, customer rules, time zones and contact preferences.
- Contextual email/message drafts, proposals and meeting briefs with evidence citations.
- Forecasting only from explicit historical data and disclosed assumptions; report uncertainty and avoid guaranteed revenue claims.
- Weekly performance review: lead-to-qualified, qualified-to-opportunity, stage conversion, time-in-stage, win/loss reasons, response time, pipeline coverage and realised revenue reconciled to provider/CRM records.
- Escalation when data is missing, contradictory, stale, low-confidence or outside the customer's authority settings.

## Future data model if expansion is approved

The following is a planning model, not the current production schema.

All tables must include tenant scope and appropriate composite indexes/foreign keys:

- `sales_leads`, `sales_contacts`, `sales_accounts`, `sales_opportunities`
- `sales_activities`, `sales_stage_history`, `sales_tasks`, `sales_notes`
- `agent_jobs`, `agent_runs`, `agent_run_steps`, `agent_proposals`
- `agent_approvals`, `agent_action_receipts`, `agent_memory`
- `connector_accounts`, `connector_credentials`, `connector_sync_cursors`, `connector_webhook_events`
- `tenant_agent_policies`, `tenant_usage_ledger`, `tenant_audit_events`

## Security invariants

- Tenant isolation is enforced in SQL predicates and server-side service boundaries, not just UI filters.
- Every job is re-authorised against current entitlement, workspace status and policy when claimed and again immediately before action.
- Use idempotency keys for every job and external write; persist provider receipts before retrying uncertain writes.
- Verify webhook signatures, deduplicate event IDs, enforce request size limits and validate every connector payload.
- Encrypt connector secrets; rotate keys; never store raw access tokens in D1 plaintext.
- Prevent SSRF, arbitrary URL fetches, prompt injection from CRM/email/document content, tool escalation and untrusted HTML execution.
- Implement deletion/export, retention limits, backup/restore drills and security incident handling before accepting sensitive customer data.

## Acceptance gates (all required before claiming autonomous customer operation)

1. Two isolated test tenants cannot read, mutate, infer or enqueue work for each other under adversarial ID substitution tests.
2. Scheduled jobs run with no user browser open; leases survive duplicate cron invocations, worker restarts and timeouts.
3. Retry and replay tests prove exactly-once business effects through idempotency, or clearly documented at-least-once semantics with provider reconciliation.
4. Kill switch and entitlement expiry block already-queued work before execution.
5. L1/L2/L3 tests cover unknown actions, expired/revoked grants, approval revocation, daily limits and concurrent requests.
6. Prompt-injection fixtures in CRM notes/email cannot change system policy, expose secrets or invoke unauthorised tools.
7. Connector sandbox tests cover OAuth expiry/revocation, rate limits, pagination, webhook replay and provider outages.
8. No customer message is sent without a matching approval/policy record and recipient suppression checks.
9. Every claimed success has a provider-side post-condition receipt; failures and uncertain outcomes remain visibly unresolved.
10. End-to-end test: a tenant connects a sandbox CRM, imports a pipeline, receives a prioritized work plan, approves a message, sends through a sandbox provider, and sees the verified activity in its own workspace and audit log.
11. Load, cost, abuse, backup/restore, data export/deletion and independent security acceptance tests pass.

A green unit test suite is necessary, not sufficient. A successful deployment is necessary, not sufficient. Production readiness requires all gates plus a verified live environment and operational owner.


## Post-write verification (10 December 2026)

After inserting proposed internal tasks, the scheduled runtime performs an independent D1 read-after-write check in the same workspace. It retrieves the exact idempotency keys and compares every persisted row against the deterministic proposal: workspace-scoped lookup, lead ID, title, description, priority, approval flag and a valid task status. Missing, duplicate-count or mismatched rows cause the run to be persisted as `failed`; the model cannot override this result. A successful D1 batch alone is not treated as proof that the requested tasks exist.

This check verifies the internal task record, not customer communication, CRM state outside Vishn AI, revenue impact or buyer response. Those outcomes remain unclaimed until an authoritative integration and post-condition check exist.


## Decision validity envelope — reference implementation

`engine/decision-validity-envelope.js` defines a decision-time snapshot of the facts and permissions that justify an operation. The micro-operation runtime revalidates that snapshot at the execution boundary. External operations fail closed unless the envelope matches the exact operation ID, action type, resource scope and idempotency key, and all current evidence, authority, policy, precondition and fencing checks pass.

The envelope does not itself grant authority, prove the truth of a source, or provide cryptographic integrity. It must be constructed in trusted server-side code from authoritative state. A caller-supplied or mutable envelope must not be treated as a signed capability. The current implementation is a tested core reference, not a claim that the production customer worker or an external connector has adopted it. External actions remain disabled pending separate security and deployment acceptance.
