# COMP-001 — Compositional program induction

**Evidence class:** implemented experiment; results must be reproduced in CI before being treated as tested.  
**Scope:** finite, synthetic transformation language. No claim of general intelligence.

## Question

Can a system infer the identities of hidden primitive transformations from demonstrations, then compose those primitives to solve unseen multi-step programs on unseen inputs?

## Method

The simulator defines eight byte-to-byte transformations. It randomly permutes their correspondence to opaque symbols. The learner receives labelled input/output demonstrations for each symbol, identifies the matching transformation from a fixed hypothesis library, then executes held-out programs of length two to five.

The held-out input values and program compositions are generated independently of the demonstrations.

## Baseline

An exact-example lookup system stores the training input/output pairs. It cannot compose multi-step programs and receives the same held-out queries.

## Metrics

- Primitive identification count.
- Exact held-out program accuracy.
- Baseline exact accuracy.
- Accuracy difference.
- Number of primitive applications and hypothesis tests.

## Run

```bash
node --test tests/compositional-generalization.test.js
node --input-type=module -e "import {runCompositionalGeneralizationExperiment as run} from './engine/compositional-generalization.js'; console.log(JSON.stringify(run(), null, 2))"
```

## Interpretation and limitations

A positive result demonstrates compositional generalisation only inside this finite DSL, given a correct hypothesis library and labelled demonstrations. It does not show that the system can invent useful abstractions, learn an unknown language, reason across arbitrary domains, or match a frontier model. The baseline is intentionally narrow; future work must compare against stronger synthesis and learned baselines, vary the primitive family, test noisy demonstrations, and measure compute under equal budgets.

The experiment is useful as a first executable test of one proposed mechanism, not as evidence that Vishn has solved general intelligence.
