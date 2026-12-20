# Vishn AI — Core Intelligence

This repository is reserved for the core intelligence system: mechanisms that represent operational reality, maintain state and memory, reason over evidence, coordinate specialised work, enforce authority boundaries, verify results and learn from outcomes.

**Vishn has one product domain: business operations.** Its core is not a generic chatbot and is not defined by a collection of model prompts. Language models may provide bounded interpretation or development-time assistance; they do not replace the system's control logic, state, policies, memory, coordination or verification.

## Core responsibilities

1. **Reality representation** — typed entities, events, commitments, evidence, provenance, uncertainty and temporal state.
2. **Memory and revision** — durable, tenant-scoped state; corrections; superseding evidence; traceable history.
3. **Reasoning and prioritisation** — deterministic domain logic plus bounded, inspectable interpretation where justified.
4. **Orchestration** — task decomposition, specialist selection, scheduling, state transitions, retries, budgets and failure recovery.
5. **Authority and execution** — explicit permissions, approval gates, idempotency, action receipts and kill switches.
6. **Verification** — independent precondition and postcondition checks; read-after-write confirmation; outcome records.
7. **Evaluation** — repeatable tests, baselines, failure injection, calibration and regression tracking.

## Repository boundary

- [VishnAI](https://github.com/Vishn-AI/VishnAI): core intelligence and runtime interfaces.
- [research](https://github.com/Vishn-AI/research): research questions, experiments, methods, results and publications.
- [website](https://github.com/Vishn-AI/website): public identity, research presentation and product website.

The core repository must not become the home for public marketing pages, brand experiments, sales collateral or standalone website assets. Dedicated product/service repositories may be created when a separate deployment or lifecycle is justified.

## Current repository state

The existing codebase contains valuable intelligence modules, deterministic business analysis, specialist orchestration, verification and persistent-data integrations. It also contains legacy public-site assets, customer interface pages, commercial workflows and deployment files from the earlier combined application.

Those legacy surfaces are not part of the intended core boundary. They are retained during a controlled extraction so that existing behaviour is not silently broken. The extraction inventory and migration rules are documented in [CORE-BOUNDARY.md](CORE-BOUNDARY.md).

## Current evidence and limitations

The repository includes deterministic operational analysis, typed memory validation, evidence-linked recommendations, bounded specialist execution, and persistence/tenant-scoping mechanisms. Some model-assisted work is bounded by schema and provenance checks.

This does not establish general intelligence, self-awareness, autonomous external execution or independently verified business impact. Current model-assisted components depend on configured inference providers. External communications and consequential third-party writes remain disabled or approval-gated. Read the runtime contracts and tests before making capability claims.

## Development

The legacy integrated application currently uses Node.js 20+ and npm:

    npm install
    npm run check
    npm test
    npm run build

These commands validate the current combined codebase; they are not proof that all legacy UI and deployment code has been extracted. Core changes must add focused unit tests and preserve tenant isolation, provenance and fail-closed permission behaviour.

## Engineering rule

A component is not complete because it returns plausible output. It is complete only when its inputs, state transitions, permissions, failure behaviour, persistence, verification and tests are explicit.
