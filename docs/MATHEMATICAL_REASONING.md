# Mathematical reasoning in Vishn

Vishn's operating cycle uses explicit mathematical procedures over structured, provenance-bearing data. These procedures are the decision substrate; they are not a claim that the system has been trained into general intelligence.

## Mathematical components

### 1. Bayesian reliability estimation

For each action class, verified outcomes update a Beta prior:

\[
p \sim \operatorname{Beta}(\alpha,\beta),\qquad
\mathbb{E}[p] = \frac{\alpha}{\alpha+\beta}
\]

A verified success adds evidence to \(\alpha\); a verified failure adds evidence to \(\beta\). Unverified outcomes are excluded. Until there are enough effective observations, Vishn labels the estimate as insufficiently informed and uses the supplied confidence rather than pretending to have learned a reliable rate.

### 2. Expected utility and constrained selection

Candidate work is ranked by:

\[
U_i = V_i P_i - R_i
\]

where \(V_i\) is expected value, \(P_i\) is estimated success probability, and \(R_i\) is an explicit risk cost. A constrained portfolio selector then respects action-count, resource-budget, dependency and conflict constraints. For small candidate sets it performs exact enumeration; larger sets use a deterministic heuristic and explicitly report that optimality is not proven.

### 3. Hypothesis updating and information gain

Competing hypotheses are updated in log space to avoid numerical underflow:

\[
P(H_j\mid E) \propto P(H_j)\prod_k P(E_k\mid H_j)
\]

The system reports Shannon entropy before and after evidence:

\[
H(P)=-\sum_j P(H_j)\log_2 P(H_j)
\]

The entropy difference is reported as information gain. It is meaningful only relative to the supplied hypotheses and likelihoods; it does not establish that those hypotheses are exhaustive or that the likelihoods are correct.

### 4. Causal graph propagation

Only edges explicitly typed as `causes` participate. The engine propagates edge strengths along acyclic paths and reports the strongest path-derived influence. Correlations and untyped relationships are not silently promoted to causal claims.

### 5. QUBO and annealing benchmark

The engine can encode a one-action selection problem as a quadratic unconstrained binary optimisation objective and compare it with classical simulated annealing. The implementation is classical JavaScript. No quantum processor is used or implied. A quantum backend remains unavailable unless a separately configured adapter returns a structurally validated, auditable receipt.

## What “training” means here

This implementation does not train a neural network or discover arbitrary concepts from raw text. It calibrates bounded decision probabilities from verified operational outcomes, updates explicit hypotheses, and evaluates deterministic policies. More capable learning requires representative labelled business histories, leakage-resistant evaluation, held-out tests, drift monitoring and rollback. Until that data exists, claiming trained general intelligence would be false.

## Validation requirements

- Verify calibration with held-out Brier score and reliability diagrams.
- Compare decisions against simple baselines and expert-labelled outcomes.
- Test adversarial, missing, stale and contradictory evidence.
- Measure utility, false positives, missed obligations, cost and latency.
- Keep unverified outcomes out of learning updates.
- Version policies and retain reproducible decision traces.
