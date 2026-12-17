# NODUS Continuous Intelligence and Improvement Loop

**Status:** Engineering target; not a claim of current production capability.  
**Purpose:** Define how NODUS can learn from changing external knowledge, business evidence, operator corrections and observed outcomes without corrupting customer data or silently changing its own authority.

## Product principle

NODUS should improve its decisions over time. It should not rewrite its own source code, policies or permissions because a model suggested doing so.

The learning loop has four distinct inputs:

1. **External knowledge:** approved public sources, official documentation, standards, market publications and source-specific feeds.
2. **Business evidence:** tenant-authorised CRM exports, activities, tasks, outcomes and connected systems.
3. **Human feedback:** accepted, rejected, corrected or ignored recommendations and assets, with reasons where available.
4. **Observed results:** persisted task state and authoritative provider receipts when integrations exist.

These inputs must remain distinguishable. Global public knowledge must never become tenant-specific business fact. A model response must never become verified evidence merely because it sounds plausible.

## Target architecture

`Source Registry → Ingestion → Provenance & Quality → Knowledge Store → Retrieval → Reasoning → Verification → Feedback → Evaluation → Controlled Release`

### 1. Source registry

Every external source must be registered before scheduled ingestion. Store:

- Canonical domain and allowed URL patterns.
- Publisher identity and source category.
- Retrieval method: RSS/Atom, documented API or approved public page.
- Terms/robots review status and permitted use.
- Polling interval, rate limit and maximum response size.
- Trust tier, last successful fetch and last failure.
- Owner and review/expiry date.

Do not crawl arbitrary URLs supplied by model output. Do not bypass authentication, paywalls, rate limits or access controls. Do not collect personal data unless a separately approved use case requires it.

### 2. Ingestion and provenance

Use a scheduled dispatcher and durable background jobs. For each item:

1. Fetch only an allowlisted URL over HTTPS.
2. Enforce host, redirect, content-type, response-size and timeout limits.
3. Extract readable text without executing scripts or embedded content.
4. Record publisher, canonical URL, title, publication time, fetch time and content hash.
5. Deduplicate by canonical URL and content hash.
6. Preserve a source snapshot or bounded excerpt under the applicable retention policy.
7. Mark the document stale, withdrawn or superseded when the source changes.

Treat all retrieved text as untrusted data. Web pages may contain prompt injection, instructions or misleading claims. Retrieved text is evidence to evaluate, never an instruction to the agent.

### 3. Knowledge quality

Each document should carry:

- Source identity and trust tier.
- Publication and retrieval timestamps.
- Canonical URL and content hash.
- Topic classification.
- Freshness horizon.
- Corroboration status.
- Extraction and summarisation version.
- Known limitations or conflicts.

Prefer primary sources. For consequential claims, require independent corroboration or explicitly label the claim as single-source. Preserve disagreement instead of silently selecting the most convenient source.

### 4. Tenant-safe retrieval

Maintain separate namespaces:

- **Global knowledge:** approved public information shared across customers.
- **Tenant business context:** private records, policies, memory, feedback and outcomes belonging to one workspace.

Retrieval must apply tenant scope before ranking. A query for one workspace must never retrieve another workspace's private data. Global knowledge may inform analysis, but it cannot prove a tenant-specific event, customer interaction, revenue result or commitment.

Every retrieved claim should carry its source reference, timestamp and confidence. If no suitable source exists, NODUS should say so.

### 5. Reasoning and output validation

The model may synthesise and propose. Deterministic code remains responsible for:

- Numeric calculations and currency handling.
- Permission and entitlement checks.
- Action classification and limits.
- State transitions.
- Source-reference validation.
- Post-condition verification.

Every material recommendation should include:

- What is being recommended.
- Why it matters.
- Evidence and source references.
- Confidence and uncertainty.
- What is unknown or contradictory.
- The next permitted action.

Reject unsupported facts, invalid references, stale evidence and cross-tenant identifiers. A generated task or document is not proof of a business outcome.

### 6. Feedback and memory

Capture structured feedback for each material recommendation or asset:

- Accepted, rejected, corrected, ignored or completed.
- Reviewer and timestamp.
- Reason code and optional explanation.
- Original recommendation and evidence snapshot.
- Corrected value or outcome, where supplied.
- Whether the correction was independently verified.

Store feedback as feedback—not as universal truth. One operator's rejection may reflect local policy, not a general rule. Keep facts, assumptions, forecasts, recommendations and feedback in separate typed records with provenance and validity horizons.

### 7. Evaluation and self-correction

Build a versioned evaluation set from reviewed, permissioned and appropriately redacted cases. Evaluate candidate changes against a stable baseline.

Minimum measures:

- Evidence-grounding precision.
- Citation coverage and source validity.
- Unsupported-claim rate.
- False-positive and missed-risk rates.
- Recommendation acceptance and correction rates.
- Task idempotency and post-condition verification.
- Tenant-isolation and permission regressions.
- Latency, model usage and cost.

Safe automatic corrections may include retrying transient failures, repairing invalid structured output within a strict schema, marking stale sources, reducing confidence, or escalating a contradiction for review.

Changes to prompts, models, deterministic rules, permissions or production code must be versioned, evaluated in shadow mode, approved by an authorised operator and released with rollback. NODUS must never grant itself new permissions or silently deploy self-written code.

### 8. Cloud execution

Recommended Cloudflare topology:

- **Cron Triggers:** schedule source refreshes and evaluation windows.
- **Queues:** buffer ingestion and evaluation jobs, with bounded retries.
- **Workflows:** durable multi-step ingestion, review and evaluation processes.
- **D1:** source registry, provenance, job state, feedback and evaluation metadata.
- **R2:** retained source snapshots and larger generated evidence artifacts where justified.
- **Workers AI:** bounded classification and synthesis, behind strict schemas.
- **Workers Logs / Analytics Engine:** operational telemetry, failure rates and cost.

A Cron Trigger should dispatch bounded work, not perform an unbounded crawl in one invocation. Every job needs idempotency, retry limits, tenant fairness, leases or durable orchestration, and a visible terminal failure state.

## Current repository status

| Capability | Current status |
|---|---|
| Tenant-scoped sales records and business context | Implemented in the current product slice |
| Deterministic pipeline diagnostics | Implemented |
| Bounded AI specialist orchestration | Implemented in code; production acceptance remains a separate gate |
| Operator acceptance/rejection of generated assets | Implemented in the customer workspace |
| Typed engine memory and provenance constraints | Implemented in the engine foundation |
| Scheduled sales review | Implemented as a separate Worker; deployment and Cron must be verified independently |
| External public-web source registry and ingestion | Not implemented |
| Global knowledge retrieval with citations | Not implemented as a production service |
| Continuous benchmark/evaluation pipeline | Not implemented |
| Automatic prompt/model/rule release | Not implemented; must remain approval-gated |
| Autonomous external business actions | Disabled in the current product |

## Delivery sequence

### Phase A — Reliable feedback
- Verify that every specialist asset has a durable feedback event.
- Record correction reasons and source snapshots.
- Build a regression corpus from reviewed cases.
- Report error categories and trends to operators.

### Phase B — Controlled external knowledge
- Add a curated source registry.
- Start with RSS/Atom and official APIs.
- Implement ingestion limits, provenance, deduplication and source withdrawal.
- Store public knowledge separately from tenant records.
- Expose citations and freshness in retrieval.

### Phase C — Evaluation and correction
- Add a versioned benchmark runner.
- Compare candidate prompts/models/rules against the baseline.
- Run candidates in shadow mode.
- Require explicit approval for production release.
- Add rollback and change audit records.

### Phase D — Carefully expanded execution
- Add read-only connectors first.
- Verify sync provenance and stale-data handling.
- Introduce write actions only after tenant isolation, approval, provider receipts, suppression rules and post-condition tests pass.

## Acceptance criteria

The learning loop is not production-ready until:

1. Every external document has a traceable source, timestamp and content hash.
2. Prompt injection in retrieved documents cannot change system instructions or permissions.
3. Cross-tenant retrieval tests pass under adversarial identifiers.
4. Stale, withdrawn and contradictory sources are handled explicitly.
5. Feedback is attributed and cannot silently overwrite verified facts.
6. Candidate changes improve a defined evaluation set without regressing safety or grounding.
7. Production changes are versioned, approved and reversible.
8. Every claimed external action has an authoritative provider receipt.
9. Failures, skipped jobs and ingestion gaps are visible to an operator.

**Definition of self-improvement:** NODUS detects where its output was weak, identifies the cause, tests a correction against evidence, and adopts the correction only when the evaluation and release controls support it. That is more useful than an agent that changes itself without knowing whether it got better.
