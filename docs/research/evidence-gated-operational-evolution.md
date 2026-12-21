# Evidence-gated operational evolution

**Status:** prototype implementation; not a validated research result  
**Date:** 2026-12-21  
**System:** Vishn AI core

## Research question

Can a business-operations intelligence system improve bounded decision policies from verified operational outcomes without allowing the learner to certify its own improvement or silently change deployed behaviour?

## Prior work

- Zhang et al., *Darwin Gödel Machine: Open-Ended Evolution of Self-Improving Agents* (2025; ICLR 2026). DGM maintains an archive of agent variants, explores multiple branches and empirically evaluates self-modifications. Reported experiments focus on coding-agent benchmarks and use foundation models to propose code changes. It does not establish general-purpose autonomous intelligence. https://arxiv.org/abs/2505.22954
- Novikov et al., *AlphaEvolve: A coding agent for scientific and algorithmic discovery* (2025). AlphaEvolve combines iterative candidate generation with automated evaluators for algorithmic and scientific tasks. https://arxiv.org/abs/2506.13131
- Iacob et al., *The Red Queen Gödel Machine: Co-Evolving Agents and Their Evaluators* (2026). This work highlights a weakness in fixed evaluators: systems can optimise for a benchmark that becomes stale or incomplete. It studies controlled epochs for changing evaluation criteria. https://arxiv.org/abs/2606.26294

These are precedents, not components Vishn can simply copy. DGM and AlphaEvolve rely on foundation-model-based proposal generation in their reported systems; Vishn's current runtime does not. Reproducing their results requires substantial compute, infrastructure and independent experiments.

## Current implementation

The new operational-evolution module implements a narrow first step:

1. Accept directly attributable, verified operational outcome records.
2. Reject records without explicit provenance and verification.
3. Search a bounded neighbourhood of policy thresholds, including archived parent policies.
4. Score candidates using balanced accuracy and a false-positive-rate constraint.
5. Require training/holdout evidence-reference disjointness.
6. Return a candidate and archive labelled with the evaluator version.
7. Never mutate the live policy or grant execution authority.

This is policy evolution, not source-code rewriting, neural-network training, continuous online learning or general intelligence. The evaluator is fixed within an experiment. The implementation cannot prove that the upstream holdout-generation process is independent; it only checks reference overlap.

## Falsifiable hypothesis

On a preregistered, temporally separated business-operations dataset, bounded archive-based threshold evolution will improve holdout balanced accuracy over the incumbent policy while respecting a predeclared false-positive-rate ceiling, and will outperform or be statistically indistinguishable from a no-search baseline.

Reject the hypothesis if holdout performance fails the preregistered effect threshold, the false-positive ceiling is exceeded, gains disappear across temporal or customer-level splits, or results cannot be reproduced from the recorded data, evaluator version and candidate archive.

## Required experimental protocol

- Freeze schema, outcome definitions, evaluator version and metric thresholds before inspecting holdout results.
- Split by time and, where applicable, customer/workspace to reduce leakage.
- Compare incumbent policy, random search, local grid search and archive-seeded search under equal evaluation budgets.
- Report balanced accuracy, precision, recall, false-positive rate, calibration, coverage, subgroup performance, latency and compute cost.
- Ablate archive seeding, mutation radius, verification filtering and evidence disjointness.
- Repeat across seeds and report uncertainty intervals.
- Preserve every candidate, rejection, input hash, evaluator version and test result.
- Keep promotion separate from experimentation; require authorised review and rollback.

## Novelty boundary

Evolutionary search, archives, holdout evaluation and guarded promotion are established prior art. This is an engineering adaptation, not a claim of a novel algorithm. A defensible novelty claim requires a literature review and evidence that a specific mechanism—potentially provenance-aware learning under changing operational objectives—adds measurable value beyond these baselines.

## Limitations

- No continuous scheduler or autonomous research loop is wired to production telemetry.
- No production business connector is implied.
- No model training or architecture-level self-modification is implemented.
- No claim of parity with Claude or other frontier models is supported.
- Candidate promotion remains external and explicitly authorised.
