# Vishn AI decision intelligence and quantum-compute boundary

## Implemented in source

This release adds an executable decision-intelligence layer in `engine/intelligence.js`:

- **Bayesian outcome estimation:** Beta-Bernoulli posterior estimates update only from records explicitly marked verified. Small samples remain labelled insufficient; the approximate interval is not presented as a formal exact credible interval.
- **Hypothesis updating and information theory:** prior probabilities are combined with supplied likelihoods in log space, normalized, and evaluated with Shannon entropy to quantify information gain.
- **Causal propagation:** only graph edges explicitly typed `causes` are traversed. Correlation and generic relationship edges are excluded. Edge strengths are model inputs, not discovered causal truths.
- **Constrained portfolio optimization:** exact enumeration for up to 20 candidate actions, respecting action-count, resource-budget, conflict and dependency constraints. Larger sets use a labelled deterministic greedy fallback; no optimality claim is made.
- **QUBO formulation and simulated annealing:** creates a one-action QUBO and solves it with a deterministic classical simulated-annealing implementation. This is quantum-inspired/classical computation, not a quantum processor.
- **Quantum provider contract:** `runQuantumBackend` accepts an injected provider adapter, validates returned variables and recomputes the returned solution's QUBO energy. With no adapter, it reports `not_configured` and submits no job.

## Pipeline integration

The 12-stage pipeline now runs the intelligence assessment during option comparison. Its result is returned with the pipeline output and included in the comparison trace. Existing permission checks, approval gates, execution verification and typed-memory boundaries remain authoritative.

Historical calibration is supplied through `context.outcome_history`. Records must include `action_type`, `verified: true` and a boolean `success`. Until a production persistence path supplies verified outcomes, the system falls back to the option's supplied confidence and labels the estimate accordingly.

Optional causal data is supplied through `context.causal_graph` with `nodes` and explicitly typed `causes` edges. Do not infer causation from correlation.

## Quantum hardware: deliberately not claimed

No quantum provider credentials, provider-specific SDK, QPU account, backend selection or production quantum job receipt were present in the inspected repository configuration. Therefore this implementation does **not** claim to have connected IBM Quantum, D-Wave or any physical quantum processor.

To enable hardware execution, implement and inject a provider adapter with `solveQubo(qubo)`, backed by the provider's supported SDK/API and server-side credentials. The adapter must return provider, backend, job ID, execution class, selected variable IDs and `receipt_verified: true` after independently validating the provider job receipt. The engine will not label a result as physical-hardware execution based on a provider string alone. Keep credentials out of source control and browser code. The pipeline must continue to benchmark against classical baselines and reject malformed results. Provider errors must not interrupt the classical decision path.

A provider label alone is not evidence of quantum advantage. Before any commercial claim, retain provider job receipts and repeatable benchmark data comparing solution quality, wall-clock time, queue time, cost and reliability against classical methods on representative customer workloads.

## Operational constraints

- This module is dependency-free JavaScript and does not require a quantum SDK.
- No customer data is sent to an external quantum service by this change.
- Resource costs and expected values must be supplied in consistent, documented units.
- Causal edge strengths and outcome labels require provenance and validation.
- The current application must not advertise quantum hardware usage or quantum advantage.

## Learning-data contract

The pipeline records the predicted success probability, calibration basis, expected utility, posterior parameters and optimizer method in the decision record passed to the persistence adapter. The memory adapter also receives the complete intelligence assessment. A durable production feedback loop still requires a tenant-scoped persistence adapter to write verified action outcomes and retrieve them as `outcome_history`; the engine intentionally does not fabricate or infer that history from generic revenue outcomes.

## Live scheduled-sales integration

The 15-minute scheduled customer-sales Worker imports the same decision-intelligence engine and applies it to the top ten independently verified proposals per workspace. It uses the deterministic source priority as the utility scale and the verifier's evidence-confidence heuristic as a bounded risk penalty. It preserves the original source score and records the adjusted decision score, evidence-confidence score, prior-only probability basis and posterior in the run report. The adjusted score feeds the existing task-priority mapping.

The Worker continues to create and verify all independently verified internal tasks; the ten-candidate limit bounds the additional optimization computation, not the set of issues recorded. No customer communication or external action is enabled.

The Worker currently has no verified action-success history. Its probability estimate therefore remains an uncalibrated prior, and the run report says so. Existing revenue outcomes are not treated as action-success labels. A tenant-scoped, action-linked outcome ledger and operator feedback path are still required before the system can learn action effectiveness from production outcomes.
