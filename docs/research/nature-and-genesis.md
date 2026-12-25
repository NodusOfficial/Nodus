# Nature and Genesis: executable construction architecture

**Status:** reference implementation; host execution adapters and infrastructure enforcement remain required.

## Nature

Vishn's nature is represented as a closed set of admissible state transitions. The reasoning process does not get to reinterpret or waive these invariants. The runtime rejects unknown transitions, authority expansion, unbounded resource use, production source writes, protected-foundation changes, unsupported claims, expired approvals and self-certification.

This gives the user's nature proposal an engineering meaning: the invariant is a precondition of a state transition, not a reminder in a prompt.

A software gate cannot protect itself from arbitrary code executing with the same privileges. The production system must also enforce isolation, least-privilege credentials, network egress controls, immutable audit records and deployment permissions outside the reasoning process.

## Genesis

`runGenesisCycle` performs one bounded construction cycle:

1. Inspect the current system.
2. Plan work with explicit dependencies and acceptance criteria.
3. Order the work and reject dependency cycles.
4. Construct source candidates in an isolated environment.
5. Test candidates.
6. Obtain independent evaluation with evidence.
7. Archive every result.
8. Optionally stage verified candidates for review.

`runGenesisProgram` repeats this process across objectives discovered by an adapter, without a new human prompt for every cycle. It stops on a finite cycle limit, resource limit, repeated objective, missing objective or failed verification.

## Adapter trust boundary

The host must supply `inspect`, `discoverObjectives`, `plan`, `construct`, `test`, `evaluate` and `archive` adapters. These are not interchangeable with one another:

- Construction runs in a disposable workspace without production credentials.
- Tests run in an isolated runner with bounded time, memory, filesystem and network access.
- Evaluation must be independent of the candidate author and retain reproducible evidence.
- Archival must be durable and append-only.
- Staging creates a reviewable candidate; it does not merge or deploy.

The reference runtime never executes generated source in its own process and never merges or deploys a candidate.

## Dimensional research boundary

Mathematical workspaces can represent finite-dimensional, infinite-dimensional, nonlinear, graph-based and higher-order structures. Infinite-dimensional objects can be represented symbolically or approximated with finite computation. This does not create an extra physical realm or remove computational resource requirements.

There is currently no verified scientific basis for an intelligence that computes or acts from a physically higher spatial dimension without a physical substrate or energy. Vishn should investigate mathematical structures through reproducible experiments rather than encode that premise as an established fact.

## Evidence and claims

These modules establish a bounded construction lifecycle and a reference transition gate. They do not establish autonomous general intelligence, consciousness, unlimited self-improvement, frontier-model parity or superiority. Those claims require separate, independently reproducible benchmarks.
