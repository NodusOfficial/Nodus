# NODUS Probability Engine

Computes transparent, entity-level Bayesian-style estimates from tenant-scoped business records. Every estimate stores its prior, observed evidence, likelihood ratios and updated posterior.

**Important calibration boundary:** v1 uses explicit heuristic priors and likelihood ratios. It is not presented as a statistically calibrated probability model. The estimates are directional until NODUS has sufficient labelled outcomes to fit and validate empirical priors and likelihood ratios. Evidence strength measures the breadth of observed signals, not predictive accuracy.

Health dimensions use:
- Client health = 1 − mean client churn posterior.
- Project health = 1 − mean project delay posterior.
- Opportunity health = mean opportunity conversion posterior.
- Task health = mean task completion posterior.
- Relationship health = mean relationship-strength posterior.

The organization score is the unweighted mean of available dimensions. A dimension with no records is omitted, never silently assigned 100.
