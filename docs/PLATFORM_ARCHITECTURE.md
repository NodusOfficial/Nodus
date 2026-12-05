# NODUS platform architecture

## Layers

1. Experience: public site, customer workspace, contextual assistant, founder command plane, billing and support.
2. Identity and tenancy: organisations, users, memberships, roles, sessions and entitlements.
3. Business context: goals, policies, operating facts, customers, opportunities, projects, decisions and outcomes.
4. Data plane: CSV/manual ingestion first; optional native connectors later; provenance, freshness, validation and quality checks.
5. Intelligence plane: deterministic metrics, risk detection, evidence retrieval, model-assisted synthesis and evaluation.
6. Agent/workflow runtime: typed tools, durable tasks, retries, idempotency, approvals and verification.
7. Governance: tenant authorization, least-privilege scopes, audit, retention, export and deletion.

## Initial Cloudflare topology

- Pages / Workers for application delivery and APIs.
- D1 for relational state.
- R2 for private source-file storage when larger original files are needed.
- Queues or Workflows for asynchronous and durable multi-step processing when required.
- Workers AI behind a replaceable model adapter.

## Current founder preview

The current deployment uses a single founder identity protected by a server-side admin secret. D1 stores leads, memory, agent runs, tasks, approvals, audit events and imported dataset rows. The current CSV endpoint accepts parsed rows, with a strict 250-row request cap. The data profiler computes deterministic completeness, uniqueness, inferred type and numeric summaries; Workers AI may add bounded interpretation.

The current action registry permits only internal task creation and task-status updates. Both require explicit founder approval. This is not a general-purpose external action runtime.

## Agent run contract

Persist actor, tenant, correlation ID, source references, timestamps, data-quality warnings, plan, tool requests, policy decisions, approval identity, execution result, verification evidence and outcome. Model output is untrusted. Validate schemas, permissions and policies before changing state.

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
