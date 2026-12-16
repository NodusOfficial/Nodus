# NODUS continuous learning

## What this implementation does

The scheduled customer-sales Worker derives a tenant-local experience snapshot from commercial outcomes. It joins outcomes to their originating lead source, but only independently source-verified outcomes influence the learned rates.

- `source_verified` outcomes are eligible for learning.
- `operator_recorded` outcomes remain visible as feedback volume but do not alter learned rates.
- `disputed` outcomes are excluded.
- Positive outcomes: won, renewed, expanded.
- Negative outcomes: lost, no_decision, contracted.
- Cohorts require at least five verified observations before comparison.
- A Beta(1,1) prior smooths small samples; Wilson intervals prevent a small apparent difference from being promoted as a strong signal.
- Comparisons are descriptive associations, never causal claims.

Each scheduled run persists a compact JSON snapshot in `customer_sales_learning_snapshots` and includes it in the run report. The next analysis cycle can use the snapshot as context. Tenant snapshots are isolated by workspace and deleted with the workspace.

## Current autonomy boundary

This is a real learning foundation, not autonomous model retraining or unrestricted self-modification. It learns descriptive patterns from verified business outcomes. It does not silently change scoring thresholds, customer strategy, pricing, outreach, permissions, production code or deployments.

## Evolution path

1. **Experience capture:** record decisions, evidence, actions, verification and outcomes with stable identifiers.
2. **Evidence quality:** distinguish observed facts, operator reports, external source verification and disputed records.
3. **Learning:** derive tenant-local patterns with minimum sample sizes and uncertainty.
4. **Evaluation:** test candidate policy changes against historical holdouts and fixed regression cases.
5. **Proposal:** produce versioned, reviewable change proposals with expected impact and rollback plans.
6. **Sandbox:** run generated code and policy candidates in isolated, resource-limited test environments.
7. **Promotion:** require explicit approval, passing tests, security checks and staged rollout.
8. **Monitoring:** compare post-release outcomes against the prior version and automatically roll back failed releases.

The system must not learn from its own unverified claims, treat correlation as causation, or rewrite production code based only on model confidence.
