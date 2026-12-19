# Vishn AI Commitment Ledger

**Status:** Domain foundation implemented; customer API, workspace experience and production migration remain pending.

## Product invariant

A commitment is a durable business obligation or expected outcome. It is not merely a task row. It retains its business relationships, owner, value, deadline, state, evidence, proposed actions and outcome across the operating lifecycle.

## Data model

Migration `0021_commitment_ledger.sql` adds three tenant-scoped tables:

- `customer_commitments`: the canonical commitment record and links to customer, project and opportunity identifiers.
- `customer_commitment_evidence`: source, supporting, contradicting, completion and verification evidence with source attribution and observation time.
- `customer_commitment_actions`: proposed and governed actions with idempotency keys and explicit approval state.

All three tables are scoped to `customer_workspaces` and cascade with workspace deletion. The migration is not considered production-ready until it is applied and verified in D1.

## State model

`engine/commitments.js` defines deterministic validation and transitions:

`created → observed → assigned → active → blocked / escalated → completed → verified`

The engine permits only explicit transitions. Completion requires an outcome. Verification requires completion/verification evidence and is blocked by unresolved contradicting evidence. Verified and cancelled are terminal states.

## Evidence and confidence

Evidence has a declared type and source. Risk assessment exposes overdue status, contradictory evidence, evidence sufficiency, a conservative confidence ceiling and human-review requirements. A lack of evidence produces a confidence ceiling of zero; model output cannot raise it.

## Execution boundary

This module does not connect email, CRM, meetings, calendar or documents. It does not autonomously send messages, make legal or financial commitments, or perform external actions. Capturing signals, persisting commitments, exposing the ledger in the customer workspace, specialist workers and verified execution are separate implementation gates.

## Remaining integration work

1. Apply and verify migration 0021 in a non-production test database, then production D1 after migration review.
2. Add authenticated, workspace-derived commitment read/create/update/evidence APIs.
3. Replace the sales-only workspace landing experience with Reality, Execution and Intelligence views, with the commitment ledger as the operational spine.
4. Link sales tasks and opportunities to commitments without silently converting every task into a commitment.
5. Add commitment specialist workers and a review queue; all external actions remain approval-gated.
6. Test tenant isolation, idempotency, contradictory evidence, deadline handling, lifecycle and deletion/export.
