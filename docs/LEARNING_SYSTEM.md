# NODUS bounded learning contract

**Status:** Engine implementation added; authenticated production feedback adapter not yet connected.

## What may learn

The sales review engine may adjust the ordering of recommendation types from explicit, tenant-scoped operator feedback. It does not learn business facts from free-form language and does not treat model output as ground truth.

## Learning rule

- Input must be loaded by an authenticated server-side adapter for exactly one workspace.
- Every feedback record must include tenant_id, recommendation_type, feedback_status and created_at.
- accepted is a positive preference label; rejected is a negative preference label.
- completed is positive only when outcome_verified=true.
- ignored, unverified completion, future-dated records, malformed records and records from another tenant are excluded.
- Feedback is weighted with a 90-day half-life.
- A Beta(2,2) prior prevents small samples from producing extreme adjustments.
- No adjustment is applied until at least five effective weighted samples exist for a recommendation type.
- The adjustment is capped at plus or minus eight points on the existing 0–100 review-ordering scale.

## Strict separation of concerns

Learning may change review preference ordering only. It must never change source evidence, source provenance or factual records; commitment status, deadlines, value or outcomes; evidence confidence or verification state; authorization, entitlements, autonomy level or approval requirements; or whether an external action is permitted.

The learning profile must be visible in internal diagnostics with its effective sample size, method and adjustment. Operators must be able to inspect and correct the feedback records that influence it.

## Production activation gate

The current engine accepts feedback as an explicit input through buildCustomerSalesReview and buildCentralIntelligenceReview. This PR does not add a database read adapter. Therefore, normal customer runs do not learn from persisted feedback until a server-side adapter is implemented that:

1. resolves the authenticated workspace from the session, never from a client-supplied tenant ID;
2. reads only that workspace's feedback records;
3. passes the scoped records into the review engine;
4. persists feedback with actor, timestamp, recommendation type and optional verified outcome reference;
5. tests cross-tenant isolation and replay/idempotency;
6. confirms that the resulting adjustment is visible in the review trace.

Do not describe the product as self-learning in production until this gate passes.

## Architecture audit notes

The current intelligence implementation is Supabase-backed: public.commitments, public.commitment_evidence, public.commitment_outcomes, public.recommendations, public.recommendation_feedback, orchestration tables and public.operational_assets are the relevant data path.

The D1 schema/0021_commitment_ledger.sql model uses customer_workspaces and is a separate unfinished domain foundation. It must not be applied to production or presented as the canonical commitment store without a deliberate migration and API plan.

The five named specialist workers in the Supabase orchestration cycle are deterministic database workstreams with persisted receipts. They are not five independent autonomous AI agents. User-submitted signals are persisted as signals and remain unassessed until source records corroborate them.

## Required next engineering steps

1. Add and test the authenticated feedback read/write adapter for the active Supabase-backed workspace path.
2. Connect event-driven commitment capture to the existing commitment lifecycle without converting arbitrary user text directly into verified commitments.
3. Expand prioritization from static urgency rules to a versioned, deterministic impact/deadline/evidence/dependency model with explainable components.
4. Add a real dependency graph and blocker propagation across commitments, opportunities, projects and tasks.
5. Add outcome attribution and evaluation: compare recommendations with verified outcomes, measure false positives and false negatives, and roll back a learning profile when calibration degrades.
6. Add tenant-isolation, RLS, migration, recovery and deployed synthetic-journey acceptance tests.
