# Micro-operation runtime

The runtime in `engine/micro-operation-runtime.js` provides the first executable layer for Vishn's specialist workforce.

## Runtime guarantees

- Agents register explicit capabilities; an operation cannot execute through an agent that lacks its requested capability.
- Plans are validated for duplicate operation IDs, duplicate idempotency keys, unknown dependencies and dependency cycles before execution.
- Independent ready operations can execute concurrently within a bounded concurrency limit.
- Dependent operations wait for every prerequisite to complete.
- A failed or unverified prerequisite blocks downstream operations.
- Write and external operations remain in `awaiting_approval` unless their operation IDs are explicitly approved for that run.
- Completion requires a verifier to return `verified: true` and at least one evidence item.
- Execution failures remain failures; an agent's result alone is not proof of completion.

## Integration boundary

The runtime accepts an injected verifier, business context, event callback and persistence callback. It does not connect directly to a database or external business system. Those adapters must be supplied by the authenticated workspace layer.

This is an initial execution runtime, not a general intelligence or self-learning foundation model. Planning policy, durable scheduling, cross-run idempotency, approval identity, audit persistence and outcome-based adaptation remain separate implementation work.
