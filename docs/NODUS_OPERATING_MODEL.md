# NODUS Operating Model

## Product identity

NODUS is a persistent business intelligence and operations factory. The customer does not operate a collection of agents. The customer works with one Central Intelligence system that understands business needs, manages internal execution and delivers verified outcomes.

## Roles

### Customer
Provides business context, objectives, corrections, preferences and outcome feedback. Receives coherent findings, decisions, deliverables and approval requests.

### Central Intelligence — the customer-facing intelligence
Central Intelligence is the single point of contact. It must:
1. Understand the business and distinguish stated requests from the underlying need.
2. Analyse business context, objectives, history, constraints and feedback.
3. Decide which work is needed and define success criteria.
4. Decompose the objective into bounded micro-operations.
5. Dispatch and supervise specialist work.
6. Challenge incomplete, contradictory, stale or unsupported outputs.
7. Request rework or clarification when necessary.
8. Verify the final result against source evidence and output contracts.
9. Deliver the result with provenance, caveats and next actions.
10. Learn from corrections and observed business outcomes without silently rewriting trusted facts or policies.

Central Intelligence is not a sixth specialist agent and must not claim that it has completed work merely because it created a plan.

### Five specialist systems — internal factory workforce
These are not customer-facing personas or chat destinations.

1. Memory: establish and maintain source-linked, tenant-scoped business context.
2. Opportunity: identify and qualify opportunities from available evidence.
3. Risk: detect exposure, neglect, stalled work and anomalies.
4. Recommendation: convert accepted findings into ranked, actionable work products.
5. Verification: independently reload source records, validate evidence and reject unsupported outputs.

Each specialist must have its own bounded task contracts, inputs, tools, permissions, state, outputs and evaluation criteria. They may execute micro-operations concurrently where dependencies permit. Their internal activity is visible in the private supervisory console, not presented as five assistants to customers.

### Owner / system supervisor
The NODUS owner supervises Central Intelligence and the entire factory through the private `/factory` route. This console is gated by the authenticated account matching `NODUS_ADMIN_EMAIL`. It exposes tenant status, orchestration cycles, failures, specialist task receipts and rework evidence. It is not linked in customer navigation.

## Customer interface

The customer workspace is Central Intelligence's front office:
- Business overview: current priorities, verified findings and recent outcomes.
- Objective brief: customer gives an outcome or business problem, not micro-prompts.
- Work history: what Central Intelligence planned, coordinated and delivered.
- Business memory: source records and context the system relies on.
- Deliverables: verified outputs, evidence, correction and outcome feedback.
- Approvals: consequential external actions wait for human authorization.
- Usage and access: clear limits and cost visibility.

The UI must not expose agent chat windows or invite customers to manage specialist agents. The customer sees one coherent NODUS operating partner.

## Quality and safe delivery

A result is not a gift until it passes inspection. Every deliverable should carry:
- Source references and observed values.
- A clear distinction between fact, inference and recommendation.
- Verification status and reason.
- Known gaps and assumptions.
- A correction/rework path.
- An outcome feedback path.

Verification must be independent of the system that generated the candidate. Unsupported, stale, conflicting or malformed results are withheld. Confidence must not be presented as a probability of business success unless calibrated evidence supports that claim.

## Feedback loop

Feedback categories include factual correction, quality issue, operating preference and business outcome. Feedback is stored as tenant-scoped context and included in subsequent Central Intelligence planning. Feedback must be attributable to the relevant deliverable, preserve its original wording, and not silently overwrite verified business records or policy. A human correction can trigger a new objective or rework cycle.

## Constrained-resource engineering

- Reuse the existing Supabase project and current schema wherever possible.
- Keep deterministic calculations, validation, state transitions and policy checks in code.
- Use model calls only for bounded interpretation, planning, research and synthesis.
- Enforce per-run budgets, retries, record limits and concurrency limits.
- Do not promise unlimited background inference on free infrastructure.
- Use durable workflows and queues only where their free quotas and execution limits support the workload.
- Do not enable external side effects without integration, authorization and an execution receipt.

## Current release boundary

The current branch contains a deterministic analysis factory over clients, projects, tasks and opportunities, with evidence checks and a bounded planner. It is not yet a fully autonomous recruitment operations platform. CRM, ATS, email, calendar and messaging integrations are not implemented. Do not claim that NODUS continuously monitors systems it cannot access.

A successful pilot must demonstrate a real tenant, real business records, one objective, a persisted Central Intelligence plan, specialist micro-operation receipts, independent verification, an evidence-backed deliverable, user correction/outcome feedback, and a subsequent cycle that consumes that feedback.
