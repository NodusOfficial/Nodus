# NODUS platform architecture

## Layers
1. Experience: public site, customer workspace, contextual assistant, founder command plane, billing and support.
2. Identity and tenancy: organisations, users, memberships, roles, sessions and entitlements.
3. Business context: company goals, policies, sales stages, customers, opportunities, decisions and outcomes.
4. Data plane: CSV ingestion first, connectors later, provenance, freshness and quality checks.
5. Intelligence plane: deterministic metrics, risk detection, evidence retrieval, model-assisted synthesis and evaluation.
6. Agent/workflow runtime: typed tools, durable tasks, retries, idempotency, approvals and verification.
7. Governance: tenant authorization, least-privilege scopes, audit, retention, export and deletion.

## Initial Cloudflare topology
- Pages for public site and application delivery.
- Pages Functions / Workers for APIs and orchestration.
- D1 for relational state.
- R2 for private source-file storage when required.
- Queues for asynchronous imports and analysis when needed.
- Workers AI or external model providers behind a replaceable adapter.

## Agent run contract
Persist tenant, actor, correlation ID, source references and timestamps, data quality warnings, plan, tool requests, policy decisions, approval identity, execution result, verification evidence and outcome. Model output is untrusted. Validate schemas, permissions and policies before changing state.

## Invariants
- Derive and verify tenant identity server-side.
- Scope every tenant-owned query.
- Keep secrets out of browser bundles and Git.
- Deny external side effects by default.
- Verify webhook signatures and prevent replay.
- Enforce import size, row, encoding and content limits.
- Use idempotency for retried mutations.
- Exclude credentials and unnecessary customer data from logs.
- Implement export, deletion, retention and tested backups before production customer data.

## Commercial system
Billing requires verified webhooks, subscription state, entitlements, metering, cancellation, refunds and reconciliation. Do not advertise paid self-serve access until end-to-end tests pass.
