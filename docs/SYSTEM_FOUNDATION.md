# NODUS system foundation

**Last reviewed:** 6 December 2026  
**Status:** Engineering reference for the current repository

## Product foundation

NODUS is built around a single operating principle: business decisions should be grounded in shared context, evidence and explicit authority. It is not a chatbot with unrestricted tools, a CRM clone or a collection of disconnected dashboards.

The current product slice is sales and business operations. The wider product direction includes customer delivery, internal workflows, planning and reporting, but each domain must be implemented and accepted independently.

## Engineering foundation

### Application runtime

- Static HTML, CSS and browser JavaScript form the current experience layer.
- Cloudflare Pages hosts the application.
- _worker.js is the advanced-mode Worker entry and API router.
- D1 (LEADS_DB) is the relational persistence layer.
- The provider-neutral model adapter is optional; NODUS owns orchestration, deterministic decisions and verification. The Pages Worker uses an explicitly selected non-Meta Qwen Workers AI binding or an explicitly configured external inference provider; it never silently falls back.
- The scheduled sales agent is a separate Worker and deployment unit.

### Code boundaries

| Area | Source | Responsibility |
|---|---|---|
| API routing | _worker.js, functions/api/* | HTTP boundary, input validation, authentication and response shaping |
| Decision pipeline | engine/pipeline.js | Traced stages from understanding through verification and memory |
| Permissions | engine/permissions.js | Fail-closed action policy and autonomy tiers |
| Memory | engine/memory.js | Typed business memory and unsupported-fact controls |
| Sales analysis | engine/sales-agent.js | Deterministic pipeline findings and task proposals |
| Customer sales | engine/customer-sales.js | Workspace-scoped sales logic |
| Client access | Worker one-time invitation acceptance | Single-use invitation validation and workspace entitlement creation; payment is arranged outside the product |
| Scheduled processing | workers/sales-agent.js | Bounded workspace selection and internal follow-up generation |
| Schema | schema/*.sql | Versioned D1 data model |
| Verification | tests/*.test.js | Unit, contract, migration and regression checks |

## Core request lifecycle

1. Parse and validate the request.
2. Apply rate limits where configured.
3. Authenticate the actor.
4. Resolve current account, workspace and entitlement state.
5. Load only authorised records.
6. Apply deterministic business rules.
7. Optionally request bounded model interpretation.
8. Validate output and evidence.
9. Authorise the requested operation.
10. Persist the result idempotently.
11. Verify the resulting state.
12. Record audit and run metadata.

## Data model foundations

- Founder-owned operational records remain separate from customer workspace records.
- Customer records are scoped by the server-derived workspace identity.
- Customer entitlements are separate from workspace content. Historical payment schemas remain for migration compatibility; payment-provider events are not processed.
- Imported data must retain source context and be subject to explicit size and row limits.
- The reserved docs/future/0014_workspace_sales_operations.sql schema is not part of the current active customer-sales API contract.

## Security foundations

- Passwords are not stored in plaintext.
- Customer session tokens are stored as hashes and have a bounded lifetime.
- Customer access is checked against account and entitlement state, including entitlement start and end dates.
- Tenant identity is derived on the server.
- Unknown action types fail closed to the highest restriction.
- Model output is never an authority source.
- Secrets remain server-side and are not committed to the repository.
- External side effects remain disabled unless a separately reviewed connector, policy, approval and verification path is implemented.

These controls do not constitute an independent security certification or a completed production security review.

## AI foundation

A configured external model provider is an optional bounded reasoning component, not the system of record or a customer communication channel. NODUS owns its orchestration and policy; it does not claim to have trained its own foundation model. Customer-facing message generation is disabled in the current release.

- Deterministic code owns calculations, thresholds, policy and state transitions.
- Models may interpret a bounded set of supplied facts.
- Model output is untrusted and must be schema-validated.
- Unsupported facts, fabricated evidence and cross-tenant references must be rejected.
- A generated recommendation does not count as an approved or completed action.
- Human approval is required at the relevant permission boundary.

## Reliability foundation

Mutating operations should be idempotent. Scheduled jobs must be bounded, tenant-fair and recoverable. Provider operations require authoritative post-condition checks. A local database write, model response or HTTP success alone does not prove an external business outcome.

The current scheduled Worker creates internal follow-up tasks. Durable leases, queue orchestration, connector retries and external action receipts remain future acceptance work unless explicitly implemented and verified.

## Release and change discipline

Run the following before release:

~~~sh
npm ci
npm run check
npm test
npm run build
~~~

Then separately verify:

- target deployment and commit;
- D1 binding and applied migration state;
- required secrets and variables;
- scheduled Worker deployment, Cron and logs;
- customer isolation and lifecycle flows;
- invitation activation and customer entitlement verification;
- backups, monitoring, incident response and support readiness.

A source-level test pass is not a deployment proof. A deployed application is not automatically a customer-ready service.

## Design foundation

The public experience should communicate the product through a consistent information hierarchy:

1. Product purpose and current value.
2. System architecture and operating model.
3. Evidence, permissions and trust boundaries.
4. Availability and implementation status.
5. Privacy, terms and customer contact.

Visual polish must not hide product limitations. Every public capability statement should be traceable to code, configuration or an explicitly labelled roadmap item.

## Change notes

Use small, reviewable changes. Preserve existing API contracts and migration order. Add regression tests for security-sensitive changes. Avoid introducing new infrastructure dependencies without a measured requirement and a documented operational owner.

// coffee break — clarity is a feature, too.
