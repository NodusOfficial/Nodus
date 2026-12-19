# Vishn AI Business Digital Twin

## Purpose

The Business Digital Twin is the deterministic, tenant-scoped operational state model used by the customer sales agent. It turns the current workspace CRM snapshot into a structured representation of companies, opportunities and recorded interactions. It is a read-only analytical model: it does not mutate customer records or infer missing commercial facts.

## Runtime integration

- Implementation: `engine/business-twin.js`
- Integration point: `engine/customer-sales.js`
- Consumers: on-demand customer sales review and the scheduled `workers/sales-agent.js`
- Input scope: leads and activities already loaded with the authenticated workspace ID in their SQL predicates.
- Output: workspace identifier, generation timestamp, entity counts, graph, deterministic metrics, evidence-quality assessment and machine-readable anomalies.

The Business Twin is included in every deterministic customer sales review as `business_twin`. The scheduled agent persists that report in `customer_sales_agent_runs.output_json`; the on-demand endpoint returns the same review structure.

## Model

### Entities

- Company: grouped by normalized company name within one workspace.
- Opportunity: one CRM lead/opportunity record.
- Activity: a recorded interaction associated with an opportunity.

### Relationships

- `company --has_opportunity--> opportunity`
- `opportunity --has_activity--> activity`

The graph is a workspace snapshot, not a global identity graph. It must never be joined across customer workspaces.

## Deterministic measures

- Active opportunities and counts by known sales stage.
- Overdue follow-ups based on the recorded due timestamp and the supplied snapshot time.
- Stale opportunities using the latest recorded customer interaction, last-contact timestamp, or creation timestamp as a fallback.
- Missing next-step count.
- Open pipeline value and won value grouped by ISO currency code. Different currencies are never added together.
- Data completeness and confidence indicators derived from observable record defects.

## Integrity rules

- Unknown stages are surfaced as anomalies and excluded from financial totals.
- Invalid, negative, or currency-less deal values are excluded from financial totals.
- Duplicate or missing lead IDs are reported; duplicate IDs are not double-counted.
- Activities that do not reference a known opportunity are reported as orphan records.
- Invalid timestamps are reported rather than silently coerced.
- Missing values remain missing. The engine does not estimate deal values, buyer intent, budgets, probability, authority or revenue.
- The confidence value describes input completeness and anomaly burden. It is not a probability that the business is healthy or that a deal will close.

## Current limitations

- The current snapshot is built from the customer CRM tables; external CRM, email, calendar and commerce systems are not yet connected.
- Company matching uses normalized company-name strings. It is not verified legal-entity resolution.
- Staleness is a configurable operational heuristic, not a prediction of churn or deal loss.
- The graph is rebuilt from each supplied snapshot; durable historical graph versioning and event-sourced reconstruction are future work.
- No external action is performed by the Business Twin.

## Acceptance tests

`tests/business-twin.test.js` covers currency separation, anomaly detection, graph relationships and integration into the customer sales review. The repository CI also runs syntax/interface checks, the complete unit-test suite and the production Worker build.

Before expanding this model, add fixture-backed tests for late-arriving CRM events, activity corrections, duplicate external IDs, timezone boundaries, multi-contact accounts, stage-history transitions and cross-workspace adversarial references.
