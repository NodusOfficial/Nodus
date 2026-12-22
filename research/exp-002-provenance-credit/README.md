# EXP-002 — Provenance-preserving delayed credit assignment

**Status:** executable synthetic experiment; not an empirical business result  
**Research area:** learning in operational control systems  
**Claim status:** no novelty or superiority claim is made

## Research question

When a business intervention produces an outcome only after a delay, can a learner improve action selection by preserving the complete decision-to-outcome lineage and assigning verified feedback to the original context, rather than to the context that happens to be current when the outcome arrives?

This is a narrow systems question. It is not a proposal for general intelligence.

## Mechanism under test

Each intervention receives an immutable decision identifier and stores:
- the context observed at decision time;
- the selected action;
- the policy version and randomisation propensity;
- the evidence/source identifier;
- the expected observation window.

When an outcome arrives, the learner accepts it only if its decision identifier resolves, its source is present, and the outcome is independently marked verified. It updates the posterior for the original context-action pair. It does not use the arrival-time context.

## Falsifiable hypothesis

Under delayed feedback and changing operational contexts, lineage-preserving contextual credit assignment will achieve higher held-out reward than (a) a non-contextual delayed learner and (b) a fixed action baseline, at equal decision budgets.

The hypothesis is rejected if the improvement is absent across preregistered seeds, fails under temporal holdout, or depends on unverified outcomes.

## Experimental design

The executable simulation has three contexts whose best actions differ. Context frequencies and action rewards change at a defined drift point. Outcomes are delayed by a seeded random number of decision steps. All policies receive the same context stream and decision budget within each seeded run.

Policies:
1. **Fixed:** always chooses the first action.
2. **Pooled delayed:** updates one action posterior across all contexts.
3. **Lineage contextual:** updates the context-action posterior captured by the original decision record.

Metrics: mean held-out reward, decision count, verified feedback count, and rejection count. Run multiple seeds; do not interpret a single seed as evidence.

## Run

Requires Node.js 20 or later.

```bash
node research/exp-002-provenance-credit/experiment.js
node --test research/exp-002-provenance-credit/experiment.test.js
```

Optional environment variables: `SEEDS`, `TRAIN_STEPS`, `HOLDOUT_STEPS`, `MAX_DELAY`.

## Controls and limitations

- The environment is synthetic and its reward function is known to the simulator.
- Randomisation is controlled by the simulator; real business interventions are often confounded and cannot inherit this causal guarantee.
- The experiment tests attribution under delayed feedback, not whether a real-world intervention caused an observed business change.
- Source identifiers are simulated. Production evidence authentication, identity, time semantics and tamper resistance are separate engineering requirements.
- The policy is a small tabular learner. No neural network, language model or foundation-model capability is evaluated.
- This protocol does not establish scientific novelty. The contribution, if any, must be demonstrated against prior work and strong baselines.

## Required next validation

Run at least 30 independent seeds; report paired differences and confidence intervals; add adversarial lineage corruption, missing outcomes, duplicate delivery, variable delay, context aliasing and non-stationary reward ablations. Freeze the protocol before inspecting holdout results. Preserve raw per-seed outputs.
