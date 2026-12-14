# Agent Protocol and Verification Contract

## Five agents only
Memory, Opportunity, Risk, Recommendation and Verification. Central Intelligence is the supervisor/orchestrator, not another specialist.

## Task contract
Each task has task_id, cycle_id, organization_id, agent_name/version, objective, permitted input references, input snapshot hash, output schema, deadline, retry budget, status and timestamps. Receipts record execution status, output hash, source references, rule version, validation and error code.

## Pipeline
Data → Memory Agent → Opportunity/Risk Agents → Recommendation Agent → Verification Agent → Confidence → Publish. Opportunity and Risk may run concurrently after a valid memory snapshot. Recommendation receives structured findings only. Verification independently reloads source rows.

## Publication gate
Publish only if tenant matches, every evidence reference resolves, current field values support the claim, deterministic rule passes, action and rationale are specific, contradictions are resolved, and verification receipt is persisted. Failed, stale, contradictory or incomplete findings are withheld.

## Confidence
Confidence is evidence completeness, not statistical probability of success. Derive it from evidence coverage, source freshness and rule determinism. Expose the factors; never fabricate precision.

## Failure behavior
No evidence means no publication. Timeouts preserve receipts and retry within budget. Schema violations are rejected. Conflicts become needs_review. Duplicate events are idempotent. Interrupted cycles resume from durable task state.

## Authority
Consequential actions require explicit approval. NODUS records recommendations and user outcomes; task creation and external execution are not represented as complete until a validated execution path and durable receipt exist. External communication, financial changes, candidate rejection and client commitments require approval and a real integration.
