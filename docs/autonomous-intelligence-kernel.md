# Autonomous intelligence kernel

## Purpose

This is Vishn's first explicit autonomy kernel: one bounded, repeatable cycle for operational self-observation and evidence-gated candidate improvement.

It is not a claim of consciousness, subjective self-awareness, general intelligence, or parity with frontier language models. The self-model is operational: it reports declared capabilities and observed component health. Unknown observations remain unknown.

## Cycle

A scheduler or durable workflow invokes one tick:

1. Load durable state.
2. Verify the pinned VED constitution digest.
3. Reject duplicate cycle identifiers.
4. Observe runtime capabilities and component health.
5. construct an inspectable self-model.
6. Ask a proposer to identify a limitation and produce a candidate in an allowed scope.
7. Ask a separately supplied evaluator to compare the candidate with the baseline on disjoint evidence.
8. Record a passing candidate for review; never promote it in this kernel.
9. Persist the cycle and audit summary.

## Immutable laws

The kernel pins `CONSTITUTION_SHA256`. A mismatch stops the cycle. Candidate scopes are restricted to `task_policy`, `reasoning_strategy`, and `memory_index`. The kernel cannot modify the constitution, source code, permissions, audit controls, or authority. A candidate must show a configurable minimum holdout gain and use non-overlapping training and holdout evidence references.

## What “constant evolution” means here

The function performs one tick and returns. It does not run an unbounded process. Continuous operation requires an external scheduler or durable workflow, persistent storage, monitoring, resource limits, and an operator-controlled stop mechanism. Schedule frequency is an infrastructure decision; it is not a property of intelligence.

A candidate passing this evaluator is not necessarily correct or safe. The evaluator may be misspecified, evidence may be biased, and holdout results may not generalise. Candidate promotion therefore remains a separate authorised release step with additional regression, adversarial, and rollback checks.

## Integration contract

The caller supplies four dependencies:

- `stateStore.load()` and `stateStore.save(state)`: durable, tenant-scoped state.
- `observe(context)`: measured runtime observations.
- `propose(context)`: a candidate and its allowed scope, or `null`.
- `evaluate(context)`: evaluator version, baseline and candidate scores, and disjoint training/holdout evidence references.

No network, database, scheduler, or business connector is silently assumed. An adapter must provide and test those dependencies.

## Current limitations

- No subjective awareness or consciousness is established.
- No foundation model is trained here.
- No autonomous source-code rewriting occurs.
- No candidate is automatically promoted.
- No scheduler or production persistence adapter is created by this module.
- No claim of frontier-model-level general capability is made.


## Registered research: VISHN-R001

The hourly research runtime now includes the bounded VISHN-R001 verified-intervention correction experiment. It compares a fixed one-shot policy, a random one-shot policy and a controller that stores a symptom-to-intervention association only after a passing postcondition receipt. The experiment has a separate deterministic seed stream and is persisted with the other cycle results.

The current generator is stationary, noiseless and limited to three symptoms and three interventions. A passing run establishes only that the implementation satisfies its synthetic protocol. It does not establish general causal reasoning, open-world learning, safe self-modification or real-world operational performance. Promotion of production code, permissions or policy remains disabled.
