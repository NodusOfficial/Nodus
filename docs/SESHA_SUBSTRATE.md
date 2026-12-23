# Sesha persistent computational substrate

**Status:** Initial research substrate with bounded synthetic experiments and an evidence-gap inventory. It is not a general-purpose AI system.

## Identity boundary

- Vishn owns the intelligence research direction, hypotheses, evaluation criteria and constitutional constraints.
- Sesha is the persistent runtime through which Vishn's internal processes execute.
- Cloudflare Worker and Durable Object are initial hosting mechanisms. They are not the definition of Sesha or Vishn.

## Current research loop

The runtime is a model-free Durable Object with SQLite-backed persistence and a scheduled execution cycle. Each cycle runs three registered experiments:

1. **Representation scaling.** Compares flat edge-list scans with adjacency-index lookups. It checks result equivalence and deterministic operation counts. Wall-clock measurements are diagnostic only.
2. **Temporal context prediction.** Compares a global-frequency baseline with a context-conditioned transition table on a deterministic synthetic order-two process, using held-out observations.
3. **Causal intervention recovery.** Creates a synthetic structural model with a known treatment effect and a confounder. It compares an observational difference-in-means estimate with a randomized-intervention estimate.

Every run stores parameters, observations, verification outcomes and timestamps. The runtime records supported hypotheses only within the benchmark conditions that produced the evidence.

## Research-gap inventory

The research planner maintains a versioned agenda and compares it with persisted experiment results. It distinguishes evidence recorded for a registered benchmark, an experiment that has not yet been run or requires investigation, and a research domain that is not implemented because the required data source, infrastructure or benchmark is absent.

Current unimplemented gaps include memory-retrieval quality, distribution-shift robustness, grounded perception, predictive world modelling and external-source provenance. The inventory does not pretend these capabilities exist. Only allowlisted experiments execute; the planner does not generate or run arbitrary code.

Read-only endpoints:
- GET /health
- GET /status
- GET /research/latest
- GET /research/gaps

## What this establishes

- A persistent process designed to run without a human prompt.
- A recurring, bounded experiment cycle.
- Reproducible synthetic experiments with explicit baselines.
- A causal-estimation test where the ground-truth effect is known.
- Durable experiment records and a machine-readable inventory of research gaps.

## What this does not establish

- Frontier-model-level general-purpose reasoning capability.
- Independent language understanding, broad knowledge or multimodal perception.
- Original scientific discovery.
- Causal discovery from real-world observational data.
- A validated world model, robust continual learning or independent source retrieval.
- Consciousness or subjective self-awareness.
- Autonomous source-code rewriting.
- Infrastructure independent of physical compute providers.

The experiments are deliberately narrow. Their success is evidence about their own synthetic test conditions, not proof of general intelligence.

## Constitutional boundaries

The runtime cannot modify its own source, constitution or permissions. Experiments are registered, bounded and deterministic. Production changes require a separately reviewed and tested release.

## Initial infrastructure

Cloudflare Workers provide execution; a SQLite-backed Durable Object provides persistent state. This is an initial host, not a permanent architectural dependency. A future Sesha-native substrate can preserve the runtime contracts while replacing the provider-specific adapter.
