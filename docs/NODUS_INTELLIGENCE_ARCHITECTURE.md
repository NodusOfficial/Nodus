# NODUS Intelligence Architecture

**Effective:** 15 December 2026  
**Status:** MVP implementation contract

## Product rule

NODUS is an event-driven business intelligence and operational asset system. It is not a prompt-to-answer interface. A user message is one event source among CRM records, business events, communications, documents, meetings, evidence and scheduled analysis.

The organization's persisted business state is authoritative. Incoming signals may challenge or update that state; they do not automatically become verified facts.

## Processing pipeline

Signals + Events + Evidence + Business Context + User Intent
→ Reality construction
→ Orchestration cycle
→ Specialist worker assignment
→ Evidence-backed findings
→ Asset generation
→ Verification and persistence
→ Delivery to the workspace
→ Scheduled/event-driven maintenance

## Boundaries

1. Every input is attributable to an organization, source, timestamp and actor where available.
2. Specialist workers produce bounded outputs. They do not independently mutate verified business reality.
3. Deterministic rules and source records remain authoritative for statuses, deadlines, amounts and outcomes.
4. A user statement is stored as a signal. It is not promoted to a verified customer fact without corroborating records.
5. A proposed commitment is not a created commitment; a proposed action is not executed.
6. External side effects remain approval-gated.
7. Confidence is null when no defensible confidence basis exists. It is never filled with a decorative score.

## MVP orchestration

The existing deterministic cycle runs five specialist workers:

- Memory: creates a versioned business-memory snapshot.
- Opportunity: identifies recorded opportunity signals.
- Risk: identifies overdue tasks, neglected client records and stalled projects.
- Recommendation: prioritizes evidence-backed findings using recorded feedback.
- Verification: rechecks source predicates before publication.

The cycle persists orchestration_cycles, agent_tasks, agent_runs, business_memory_snapshots, recommendations, recommendation evidence and events.

The Intelligence Console calls process_intelligence_signal. That transaction persists the message in an organization-scoped conversation; records a user_signal_captured event; runs the deterministic orchestration cycle; links the cycle to the triggering event; regenerates the five persistent operational assets; and returns worker receipts and generated asset types.

## Persistent assets

Table: public.operational_assets

| Asset type | Source of truth |
|---|---|
| COMMITMENT_MAP | Commitments, customers and opportunities |
| EXECUTION_QUEUE | Open tasks, commitments and worker tasks |
| RISK_REGISTER | Verified recommendations, blocked/overdue commitments and explicitly unassessed incoming signals |
| OUTCOME_LEDGER | Commitment outcomes and recommendation outcomes |
| OPERATIONAL_MEMORY | Business-memory snapshots, events and conversation history |

Each asset is organization-scoped, versioned, timestamped, source-linked and persisted. RLS permits organization members to read only their own assets. Writes occur through controlled database functions.

## API contract in the current Supabase-backed MVP

The product UI uses authenticated Supabase RPC and table access rather than a separate public REST gateway.

- Signal processing: rpc process_intelligence_signal with organization, message and optional conversation ID.
- Asset retrieval: select from operational_assets under RLS.
- Asset regeneration: rpc regenerate_operational_assets with organization ID.
- Commitment create/update/read: existing tenant-scoped commitments table and lifecycle RPCs.
- Risk retrieval: current RISK_REGISTER asset, sourced from verified recommendations and commitment exposure.

The requested /api/* URL facade is not claimed as implemented. It can be added without changing the domain contract.

## Independent work-planning capability

The workspace now includes `nodus-intel.js`, a deterministic domain planner that runs in the browser without a hosted model or external inference API. It classifies common business objectives across revenue follow-through, customer retention, delivery control, receivables follow-through, proposal creation, document production and general business analysis. It filters workspace records by the objective domain and ranks selected commitments, tasks and projects using recorded deadline, status, priority and owner fields. It produces a structured draft containing deliverables, a proposed work sequence, evidence requirements, record references, a review-priority rationale and explicit action controls. This score is a review heuristic, not a probability or forecast.

Plans can be exported as Markdown and, after an explicit operator click, their proposed steps can be added to the internal task queue. Creating those tasks is an internal database write; it does not send messages, alter customer systems, move money or prove completion. The plan and its classification are transparent and rule-based, not a trained foundation model or general natural-language reasoner.

Migration `20261218190000_business_work_plans.sql` adds organisation-scoped, RLS-protected plan persistence. The persistence and editor-only insert policies have been applied to the connected Supabase project. Other environments must apply both migrations before enabling saved plan history.

## Current implementation boundary

- The five assets are durable generated snapshots, not five autonomous AI agents.
- The core Supabase orchestration cycle is deterministic database analysis. It creates source-backed findings, rechecks database predicates and persists operational assets.
- Daily and weekly briefings are generated from structured database records by a scheduled SQL function. The daily job runs every day; the weekly job runs separately on Mondays. These are evidence-led deterministic reports, not model-written reports.
- A separate authenticated Cloudflare Workers AI endpoint can interpret a saved briefing on demand. It validates the user's Supabase session, reads only a briefing visible under that user's RLS policies, and persists a versioned analysis under the same organization.
- AI briefing analysis is interpretive, not verification. Every retained summary, priority and pattern must cite record IDs already present in the saved briefing. Unsupported references are discarded; an uncited executive summary is rejected. Numeric metrics, source facts, lifecycle state and outcomes remain owned by the database.
- AI interpretation is generated on demand from the report feed; it is not yet automatically generated by the daily/weekly scheduler. The deterministic briefing remains available if Workers AI is unavailable.
- A plain-language signal is persisted and used as context for asset generation. It is not yet semantically extracted into a customer/opportunity/commitment unless the relevant structured record is supplied or a verified rule identifies it.
- A cycle receipt and asset timestamps provide traceability. Worker status is not represented as autonomous execution beyond the recorded deterministic cycle.
- Document ingestion, email/meeting connectors and autonomous external execution are not implied by this release.

## Acceptance tests

1. A member submits a signal; it is persisted with organization, user, conversation and event references.
2. An orchestration cycle is created and linked to that signal event.
3. Five specialist worker receipts are persisted.
4. All five operational assets are created or updated and survive reload.
5. Each asset exposes source references and its last update time.
6. A signal without corroborating evidence remains unassessed.
7. No commitment, customer status, revenue amount, outcome or external action is fabricated.
8. A member from another organization cannot read the assets or process a signal for this organization.
9. Regeneration refreshes the same five asset records rather than creating duplicates.