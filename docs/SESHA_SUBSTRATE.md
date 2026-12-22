# Sesha persistent computational substrate

**Status:** Initial deployed research substrate; not a general-purpose AI model.

## Identity boundary

- Vishn owns the intelligence research direction, hypotheses, evaluation criteria and constitutional constraints.
- Sesha is the persistent runtime through which Vishn's internal processes execute.
- Cloudflare Worker and Durable Object are initial hosting mechanisms. They are not the definition of Sesha or Vishn.

## Current implementation

The runtime is a model-free Durable Object with SQLite-backed persistence and a scheduled alarm. It runs two bounded experiments every five minutes:

1. Representation scaling compares flat edge-list scans with adjacency-index lookups. It checks result equivalence and counts operations. Wall-clock measurements are diagnostic only.
2. Temporal context prediction compares a global-frequency baseline with a context-conditioned transition table on a deterministic synthetic order-two process, using a held-out segment.

Each cycle stores experiment parameters, observations, verification outcomes and timestamps. Read-only status endpoints expose aggregate runtime status and recent research records.

## What this establishes

- A persistent digital process that can run without a human prompt.
- A recurring experimental loop.
- Reproducible, deterministic experiment inputs.
- Stored results and explicit verification outcomes.
- A first testbed for investigating representation and temporal modelling.

## What this does not establish

- Claude-level capability or general-purpose reasoning.
- Independent language understanding, broad knowledge or multimodal perception.
- Original scientific discovery.
- Consciousness or subjective self-awareness.
- An autonomous source-code self-rewriter.
- Infrastructure independent of physical compute providers.

The experiments are narrow and deliberately labelled as such. Their success is evidence about these test environments only.

## Constitutional boundaries

The runtime cannot modify its own source, constitution or permissions. Experiments are bounded by fixed input limits. Production changes require a separately reviewed and tested code release.

## Initial infrastructure

Cloudflare Workers provide execution; a SQLite-backed Durable Object provides persistent state and scheduled execution. This is an initial host, not a permanent architectural dependency. A future Sesha-native substrate can preserve the same runtime contracts while replacing the provider-specific adapter.

## Read-only endpoints

- GET /health
- GET /status
- GET /research/latest

No public write or execution endpoint is exposed.
