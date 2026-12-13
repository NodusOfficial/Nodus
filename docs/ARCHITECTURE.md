# NODUS intelligence architecture

## Runtime boundary

NODUS Operator is the first commercial system built on the NODUS multi-agent intelligence architecture. The first release focuses on service businesses and operational prioritisation.

## Processing graph

1. **Workspace context** — tenant-scoped clients, projects, tasks, opportunities and business profile.
2. **Specialist execution** — eight independent task-specific agents execute concurrently: stalled opportunity, opportunity next-step, client engagement, project risk, task deadline, task ownership, pipeline quality and portfolio pattern.
3. **Hybrid reasoning** — each specialist combines inspectable deterministic analysis with bounded Workers AI interpretation when the `AI` binding is present. Model failure or malformed output falls back to deterministic findings.
4. **Evidence verification** — a separate verifier checks that every cited record and field still exists and matches the current workspace state. Unsupported findings are rejected.
5. **Orchestration** — duplicate fingerprints are consolidated, verified findings are prioritised and persisted, and agent execution metadata is recorded.
6. **Customer delivery** — the workspace exposes priorities, evidence, recommended next steps and the status of each recommendation.

## Agent contracts

Each agent receives the workspace record snapshot and a bounded execution context. It returns candidate findings, execution metrics and a reasoning mode. Model-generated candidates must:
- use a category assigned to that specialist;
- reference an existing source record in the current workspace;
- include at least one evidence item with an exact source field and value;
- provide a concise rationale and a human-reviewable next action;
- avoid claiming that an action has been executed.

The orchestrator does not grant agents direct access to third-party systems or authority to send messages, change customer records or perform consequential actions.

## Isolation and persistence

All customer records, orchestration runs and agent runs are scoped to the authenticated workspace. The API resolves workspace identity from the server-side session and entitlement. Model prompts receive only the bounded record fields needed for the relevant specialist domain.

## Failure behaviour

- A failed specialist is recorded and does not prevent successful specialists from completing.
- A malformed or unavailable model response falls back to deterministic analysis.
- Evidence that no longer matches the current source record is rejected.
- The customer sees only verified findings.
- The public demonstration uses a fixed illustrative dataset and is rate-limited.

## Current implementation boundary

The current release has eight task-specific agents and one independent verification agent. The Workers AI binding provides model-backed interpretation; deterministic analytical rules provide inspectable guardrails and fallback behaviour. The system does not claim autonomous execution of external business actions, native third-party integrations, or guaranteed commercial outcomes. Those capabilities require separate implementation and evaluation.
