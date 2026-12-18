# NODUS Impact Intelligence

**Status:** Deterministic domain module added; production persistence and customer workflow integration remain separate acceptance gates.

## What this module does

- Scores commitment review priority from disclosed, deterministic components: overdue time, declared priority, contradictory evidence, missing owner and missing deadline.
- Displays recorded commitment value only as exposure context. It does not call that value lost revenue or realised benefit.
- Measures before/after revenue, cost or time changes only when both observations are explicitly verified and carry source references.
- Reports deterioration as a negative result.
- Explicitly states that observed change does not establish that NODUS caused it.

## What it does not claim

It does not predict conversion, infer buyer intent, estimate causal lift, or create a monetary benefit from a commitment's face value. No model is required for these calculations.

## Next integration gates

1. Persist assessment snapshots and source references under the authenticated tenant.
2. Show score components and evidence in the commitment command centre.
3. Capture a baseline before intervention and an observed outcome after intervention.
4. Require source-backed verification for both measurements.
5. Report time saved, cost avoided and revenue change separately; do not sum unlike units.
6. Compare against a documented baseline or matched control before making causal claims.
7. Exercise the workflow against two isolated synthetic tenants in the deployed environment.
