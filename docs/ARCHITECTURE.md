# NODUS intelligence architecture

## Runtime boundary

NODUS Operator is the first commercial system built on the NODUS multi-agent intelligence architecture. The first release focuses on service businesses and operational prioritisation.

## Processing graph

1. **Workspace context** — tenant-scoped clients, projects, tasks, opportunities, conversations, text documents and business profile.
2. **Central task assignment** — before execution, the central intelligence creates one uniquely identified micro-task per specialist. Each assignment carries the specialist objective, allowed input collections, permitted finding categories, record counts, input snapshot hash and acceptance criteria. Specialists receive only their assigned collections plus shared business-profile context.
3. **Specialist execution** — nine independent task-specific agents execute their assigned micro-tasks concurrently: stalled opportunity, opportunity next-step, client engagement, project risk, task deadline, task ownership, pipeline quality, portfolio pattern and business knowledge.
4. **Hybrid reasoning** — each specialist combines inspectable deterministic analysis with bounded Workers AI interpretation when the `AI` binding is present. Model failure or malformed output falls back to deterministic findings.
5. **Evidence verification** — a separate verifier checks that every cited record and field still exists and matches the current workspace state. Unsupported findings are rejected.
6. **Central supervision** — the supervisory intelligence challenges each evidence-verified candidate for overstatement, weak evidence, duplication and actionability. It can retain or reject known findings and rank retained findings; it cannot create or rewrite facts.
7. **Orchestration and persistence** — duplicate fingerprints are consolidated, specialist failures are isolated, supervision is recorded, and verified findings plus execution telemetry are persisted.
8. **Customer delivery** — the workspace presents a calm operating picture, prioritised feed, evidence inspection, next actions, last-cycle continuity and a transparent view of specialist-system activity.
9. **Autonomous refresh loop** — business-record and recommendation-feedback mutations enqueue one tenant-scoped analysis request. A leased, debounced D1 queue coalesces concurrent changes, runs the same orchestration path in the background and retries safely after a worker interruption.
10. **Feedback loop** — completion, irrelevance and incorrect-finding feedback are stored as tenant-scoped events. The supervisor may use this history to adjust ranking, but feedback cannot rewrite evidence or erase a currently supported critical risk.

## Agent contracts

Each agent has its own versioned objective, instructions, allowed categories and input collections. It receives only bounded fields from the collections relevant to its task, plus selected business memory. It returns candidate findings, execution metrics and a reasoning mode. Model-generated candidates must:
- use a category assigned to that specialist;
- reference an existing source record in the current workspace;
- include at least one evidence item with an exact source field and value;
- pass an initial exact-value check before entering independent verification;
- provide a concise rationale and a human-reviewable next action;
- avoid claiming that an action has been executed.

The central supervisor receives only evidence-verified candidate findings. It returns decisions and an ordering over known fingerprints; incomplete or malformed supervisory output triggers deterministic priority fallback. It cannot manufacture new recommendations. Each specialist task receives a completion receipt with its output hash, finding counts and gate results. A separate final source recheck reloads the current workspace records immediately before persistence, so changes made during analysis invalidate stale evidence.

The orchestrator does not grant agents direct access to third-party systems or authority to send messages, change customer records or perform consequential actions. Automatic operation currently means autonomous analysis and prioritisation of the customer's NODUS workspace data; it does not mean unapproved external execution.

## Isolation and persistence

All customer records, orchestration runs and agent runs are scoped to the authenticated workspace. The API resolves workspace identity from the server-side session and entitlement. Model prompts receive only the bounded record fields needed for the relevant specialist domain.

## Failure behaviour

- A failed specialist is recorded; its output is excluded from verification. The full customer delivery cycle is held until every assigned specialist task passes its contract and review gates.
- A malformed or unavailable model response falls back to deterministic analysis.
- Evidence that no longer matches the current source record is rejected.
- The customer sees only verified findings from a fully approved cycle. A held cycle does not publish new findings or close prior recommendations as stale.
- The final database recheck rejects findings whose source fields changed while the analysis was running.
- The public demonstration uses a fixed illustrative dataset and is rate-limited.

## Current implementation boundary

The current release has nine task-specific agents, one independent evidence verifier and one central supervisory review. Conversation records and text documents are available as business-memory sources; binary file upload and external-drive sync are not included. The Workers AI binding provides bounded model-backed specialist interpretation and supervisory challenge; deterministic analytical rules provide inspectable guardrails and fallback behaviour. Evidence confidence describes source-field coverage, not a probability that a commercial outcome will occur. The system does not claim autonomous execution of external business actions, native third-party integrations, or guaranteed commercial outcomes. Those capabilities require separate implementation and evaluation.
