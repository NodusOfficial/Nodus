# NODUS platform architecture

**Document status:** Current architecture and implementation boundary  
**Last reviewed:** 9 December 2026  
**Source of truth:** Application code, migrations, tests and deployment configuration. This document separates repository implementation from environment-dependent deployment and future design.

## 1. System purpose

NODUS is a business reality and supervised execution system. It connects structured business context, native deterministic domain reasoning, human-controlled authority and auditable internal work.

The architecture is platform-independent at the product level. The current product slice focuses on business context, sales operations, customer workspaces, internal tasks and evidence-backed recommendations. A universal business operating system is the product direction, not a claim that every business domain or connector is implemented today.

## 2. Architecture principles

1. **Identity before data:** establish the authenticated actor and workspace before loading tenant-owned records.
2. **Evidence before synthesis:** deterministic calculations and source records remain authoritative; AI may interpret but cannot invent verified facts.
3. **Policy before action:** every mutation passes server-side authorization, entitlement and action-policy checks.
4. **Proposal is not execution:** distinguish proposed, approved, executed, persisted and verified states.
5. **Fail closed:** unknown action types, missing policy context and incomplete authority default to denial or the highest restriction.
6. **Tenant isolation in the data path:** scope queries and mutations in server-side services and SQL, not only in UI state.
7. **Idempotent operations:** retries must not create duplicate business effects.
8. **Honest readiness:** source code, configured infrastructure, successful deployment and customer acceptance are separate states.

## 3. Logical system layers

| Layer | Responsibility | Current implementation |
|---|---|---|
| Experience | Public site, founder console, customer portal, sales workspace and billing UI | Static HTML/CSS/JS served by Pages Worker |
| Identity and tenancy | Accounts, sessions, invitations, entitlements and workspace authority | Customer account/session tables and server-side session checks |
| Business context | Leads, activities, tasks, customer requests, updates and operating records | D1 relational tables |
| Data plane | Import, validation, profiling and persisted records | CSV-derived profiling and D1; bounded request size |
| Intelligence | Native deterministic commitment reasoning, specialist rules and evidence-linked assets | engine/model-uno.js, engine/briefing-analysis.js, engine/specialist-agents.js, engine/pipeline.js |
| Workflow runtime | Agent runs, proposals, approvals and internal task mutations | Internal task operations and separate scheduled sales Worker |
| Governance | Permissions, rate limits, audit, export and lifecycle controls | L1/L2/L3 policy primitives, request limits, audit records and customer lifecycle APIs |

## 4. Deployment topology

### 4.1 Pages application

- Cloudflare Pages serves the static application. The production build command is npm run build, which embeds the current public assets into _worker.js before deployment.
- _worker.js is the advanced-mode Worker entry and API router.
- LEADS_DB is the D1 binding for operational, customer and billing data.
- No external model-inference binding or API key is required by the current native runtime.
- NODUS_ADMIN_TOKEN is a server-side secret for founder-controlled operations and related request protection.
- NODUS_APP_URL identifies the canonical application origin.
- `NODUS_PAYPAL_ME_URL` is a public HTTPS PayPal.Me destination configured as a Cloudflare Pages variable. The billing page and reference-submission API remain disabled until it is valid. PayPal API checkout is not enabled.

### 4.2 Scheduled sales Worker

workers/sales-agent.js is a separate Cloudflare Worker configured by wrangler.sales-agent.toml. It is intended to run every 15 minutes, select active and entitled workspaces, analyse workspace-scoped sales records, create idempotent internal follow-up tasks and persist run reports.

Deploying the Pages application does not deploy this Worker. Its deployment, Cron Trigger, bindings and successful invocations must be verified independently.

### 4.3 Infrastructure not currently implied

R2, Queues, Workflows, external CRM connectors, outbound communication providers and calendar integrations are architectural options or future work unless separately provisioned and tested. Their appearance in a conceptual architecture does not mean they are enabled in production.

## 5. Request and data flow

1. A request reaches the Pages Worker.
2. The route validates method, input shape, size and rate-limit requirements.
3. Founder routes validate the founder credential. Customer routes resolve the session token and re-check account, workspace and entitlement state.
4. Tenant-owned reads and writes use the server-derived workspace ID.
5. Deterministic services load relevant records and compute operational signals.
6. Native deterministic engines analyse explicit business signals and structured records. No external model API is called. Missing or ambiguous facts remain unresolved.
7. The application validates proposed output, evidence references and action policy.
8. An allowed internal action is executed only within the current permission boundary.
9. The persisted result is checked and the run/audit record is updated.

## 6. Decision and execution pipeline

engine/pipeline.js implements a traced 12-stage pipeline:

1. Understand the request.
2. Retrieve relevant context.
3. Gather evidence.
4. Apply constraints.
5. Propose options.
6. Compare options.
7. Select a direction.
8. Decompose the work.
9. Execute an allowed operation.
10. Verify the result.
11. Record the outcome.
12. Update typed memory.

The pipeline is a decision and governance structure, not permission for arbitrary tools. No third-party model inference participates in the current execution path. engine/permissions.js defines L1/L2/L3 boundaries; unknown actions default to L3. L3 requires an explicit unexpired grant and per-execution approval. Current execution remains limited to internal task operations.

## 7. Identity, tenant and data boundaries

- Customer authority is derived from the authenticated server-side session.
- Request-body workspace identifiers are not authoritative.
- Customer sales APIs scope records to the authenticated workspace.
- Customer password handling uses PBKDF2-HMAC-SHA-256.
- Session tokens are stored as SHA-256 hashes and expire after seven days.
- Entitlement status and its start/end window are checked for customer access.
- Public enquiry and selected billing creation routes use D1-backed rate limits.
- Secrets must not appear in browser assets, URLs, repository files or logs.

The current schema is defined by migrations 0001, 0003–0013 and 0015–0018. Migration 0018 defines the tenant-scoped revenue outcome ledger; outcomes remain operator-recorded unless a separate source-verification process establishes otherwise. Migration docs/future/0014_workspace_sales_operations.sql is a reserved alternative workspace_* model and must not be applied to the current production data path until its API layer is implemented and migrated.

## 8. Native intelligence and model boundary

The current operational core does not call Meta, Llama, Workers AI, OpenAI, Anthropic or another hosted inference service. The native engine in engine/model-uno.js performs specialised deterministic commitment extraction, source-span preservation, explicit owner extraction, timezone-aware deadline interpretation, status classification and risk triage. engine/briefing-analysis.js and engine/specialist-agents.js provide deterministic source-linked analysis. This is a specialised operational reasoning system, not a trained general-purpose foundation model.

Deterministic application logic owns calculations, priority rules, entitlement checks, permissions and state transitions. Unknown owners, ambiguous dates, unsupported values and unverified outcomes remain unknown. A candidate is not a persisted commitment until an authorised operator approves it. No engine can grant permissions, choose another tenant, mark an unverified result as complete or bypass human approval.

## 9. Current execution boundary

Implemented internal operations include task creation and task-status updates through allowlisted paths and the current approval model. The current product does not autonomously send email, WhatsApp or other customer communications; write to external CRM, calendar or commerce systems; initiate payments or refunds as an autonomous business decision; sign agreements or make legal commitments; or guarantee revenue, conversion or other business outcomes.

## 10. Operational readiness model

| State | Meaning |
|---|---|
| Implemented | Source code and tests exist in the repository |
| Configured | Required environment variables, secrets, bindings and provider resources are present |
| Deployed | The intended commit and separate workers are running in the target environment |
| Verified | Integration tests and provider-side post-conditions have passed |
| Accepted | Customer onboarding, support, legal, privacy, security and operational gates are complete |

A green source CI run proves neither deployment nor production acceptance.

## 11. Production acceptance requirements

- Apply and verify the required D1 migrations in the target environment.
- Deploy Pages and the scheduled Worker independently; verify bindings, Cron and logs.
- Run adversarial multi-tenant tests against at least two isolated customer accounts.
- Test PayPal.Me reference submission, founder-only verification, 30-day entitlement creation, same-email activation and expiry using a controlled transaction. Do not claim automatic provider verification or recurring subscriptions.
- Verify invitation, activation, login, logout, reset, suspension, export and deletion flows.
- Complete independent security review, backup restoration, monitoring, incident response and abuse controls.
- Review customer agreements, privacy disclosures, data processing, retention, support and applicable legal obligations.
- Validate a real customer workflow and record delivered outcomes before making commercial performance claims.

## 12. Related engineering references

- docs/SYSTEM_FOUNDATION.md — engineering foundations, boundaries and implementation map.
- docs/SECURITY_AND_TRUST.md — controls, data handling and unresolved trust requirements.
- docs/AGENT_RUNTIME_CONTRACT.md — sales-agent contract and acceptance gates.
- docs/LAUNCH_GATES.md — release acceptance checklist.
- OPERATIONS-RUNBOOK.md — deployment and operations procedure.


## 13. Decision intelligence and quantum-compute boundary

The executable decision-intelligence implementation is in `engine/intelligence.js`, integrated into `engine/pipeline.js`, and called directly by the scheduled customer-sales Worker (`workers/sales-agent.js`).

- Verified outcome history feeds Beta-Bernoulli posterior estimates; unverified records do not update calibration.
- Hypothesis likelihoods are combined and normalized in log space; Shannon entropy quantifies uncertainty reduction from supplied evidence.
- Causal impact propagation traverses only explicitly typed `causes` edges. Other relationship types are not treated as causal.
- Portfolio selection enforces action-count, budget, dependency and conflict constraints. Exact search is used for up to 20 options; larger sets use a labelled heuristic fallback.
- A one-action QUBO is generated and benchmarked with classical simulated annealing. This is quantum-inspired classical computation, not quantum hardware.
- A provider-neutral quantum adapter contract validates provider output. No provider adapter or quantum credentials are configured in the current deployment, so the default state is `not_configured`; no QPU job is submitted. A physical-hardware result is only labelled as such when the adapter supplies a verified provider receipt.

The unified pipeline passes prediction probability, calibration basis, posterior parameters and optimizer method to its decision-record persistence adapter. The scheduled Worker applies a bounded top-ten assessment to independently verified proposals and uses its evidence-adjusted score to set internal task priority. A durable feedback loop still requires tenant-scoped storage and retrieval of verified action outcomes; generic revenue outcomes are not silently reclassified as action success. The scheduled Worker currently labels its probability estimate as prior-only until that ledger exists. See `docs/INTELLIGENCE_AND_QUANTUM.md`.
