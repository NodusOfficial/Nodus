# COMP-001 — Compositional program induction

**Status:** Implemented synthetic experiment; registered in the hourly research runtime. Results remain scoped to this benchmark.

## Question

Can a system infer hidden primitive transformations from demonstrations and compose them correctly in unseen programs?

## Method

The benchmark assigns eight symbols to hidden 8-bit transformations. Training examples reveal each symbol's behavior on selected inputs. The candidate infers the primitive mapping and applies compositions of two to five symbols to held-out inputs. The baseline is a direct lookup method that has no compositional rule and therefore cannot answer unseen multi-symbol programs.

## Runtime integration

The hourly Vishn research worker runs COMP-001 with a cycle-derived deterministic seed, 16 examples per primitive and 500 held-out programs. The raw result is stored with the other registered experiment records. The research gap planner reports the experiment independently. It does not modify production policies or code.

## Reproduction

```bash
node --test tests/compositional-generalization.test.js
```

The runtime's seed schedule and complete experiment parameters are recorded in each research cycle.

## Interpretation and limits

A successful run demonstrates finite symbolic primitive identification and composition in the benchmark's 8-bit transformation DSL. It does not demonstrate natural-language understanding, open-ended abstraction, real-world transfer, causal discovery, general intelligence, or superiority to frontier models. The lookup baseline is intentionally limited; future work must add stronger baselines, distribution shifts, noisy demonstrations, and independent benchmark families.

## Next experiments

1. Add compositional depth beyond the training distribution.
2. Add noisy and incomplete demonstrations with calibrated abstention.
3. Compare against a search-based program synthesis baseline under equal compute.
4. Hold out primitive families, not only input/program instances.
5. Run multiple independent seeds and report confidence intervals.
