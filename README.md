# Vishn AI — Core Intelligence

Vishn exists to operate business operations. This repository contains the executable core: domain reasoning, mathematical decision methods, specialist agents, orchestration, memory, authority controls, verification and evaluation.

It is not the public website, a customer interface, a marketing repository or a prompt collection.

## System responsibilities

- **Operational reality:** represent organisations, events, commitments, transactions, evidence, provenance, uncertainty and time.
- **Cybernetic control:** observe state, compare it with objectives and constraints, select bounded interventions, measure outcomes and revise internal state.
- **Intelligence:** model-free reasoning over structured business state, provenance-bearing evidence, constrained optimisation, registered specialists, explicit authority and independent verification. No chatbot or hosted language model is part of the runtime.
- **Dialogue:** `engine/dialogue.js` answers a bounded set of operational questions from persisted workspace records, attaches evidence references and explicitly declines unsupported general-knowledge questions. It is a native deterministic dialogue kernel, not a trained general-purpose language model.
- **Specialist agents:** execute narrow, testable workstreams with explicit inputs, outputs, budgets and failure states.
- **Orchestration:** decompose objectives, assign work, coordinate parallel results, resolve evidence and supervise task lifecycle.
- **Memory:** preserve sourced facts, assumptions, forecasts and recommendations with revision history.
- **Authority:** classify actions, enforce permissions, approval gates, budgets and kill switches.
- **Verification:** independently check source references and postconditions before accepting results.
- **Evaluation:** compare against deterministic baselines, inject failures and measure accuracy, calibration, latency and resource use.
- **Self-model:** `buildSelfModel()` reports declared capabilities, observed component health, unknowns and blockers. It is operational introspection, not consciousness; missing observations remain unknown.
- **Guarded adaptation:** `proposeSafeAdaptation()` forms a bounded candidate from verified, directly attributable outcomes and evaluates it on a separate holdout set. It never mutates the live policy; promotion requires separate authorised review.

## Architecture

`engine/` contains the domain and intelligence implementation.

`core/` exposes the stable programmatic entry point.

`functions/`, `workers/` and `supabase/` contain runtime and persistence adapters. They must not own domain truth; they call the core under authenticated tenant scope.

`schema/` contains versioned data contracts. `tests/` contains unit, integration and regression tests. `docs/` records implementation contracts and research-informed design constraints.

## Start

Requires Node.js 20 or later.

```bash
npm install
npm run check
npm test
```

Run the deterministic multi-specialist orchestration experiment:

```js
import { runIndependentOrchestration, evaluateOperationalControls, buildSelfModel, proposeSafeAdaptation } from "./core/index.js";

const result = await runIndependentOrchestration({
  workspaceId: "example-workspace",
  objective: "Review revenue and delivery operations",
  leads: [], invoices: [], payments: [], contracts: [], commitments: []
});

const control = evaluateOperationalControls({
  metrics: [{ id: "overdue_receivables", target: 100, observed: 62, direction: "at_least",
    impact: 2, confidence: 0.9, effort: 1, gain: 0.35, max_step: 20 }]
});

const self = buildSelfModel({ observations: [] });
const adaptation = proposeSafeAdaptation({
  current_policy: { version: "1", priority_threshold: 0.5 },
  outcome_history: [],
  holdout_history: []
});

console.log(result.status, control.proposals, self.blockers, adaptation.status);
```

## Decision validity at execution time

`engine/decision-validity-envelope.js` implements a fail-closed Decision Validity Envelope (DVE). It binds an operation to its evidence versions and freshness bounds, authority principal/scopes/epoch, policy version, resource scope, preconditions, fencing token, idempotency key and independent verification plan. Immediately before execution, the micro-operation runtime revalidates those assumptions. Missing observations, stale evidence, revoked or changed authority, policy drift, scope changes, changed preconditions, stale fencing tokens and consumed idempotency keys reject the operation.

External micro-operations now require a DVE as well as the existing action-specific constitutional grant and per-operation approval. The envelope is not a signature or a substitute for authenticated server-side state: callers must build it inside a trusted boundary and supply current state from authoritative systems. This reference implementation is covered by regression tests; it has not yet been integrated into the production Pages approval endpoints or deployed external connector execution, which remain disabled.

## Cybernetic operational control

`engine/operational-control.js` evaluates measured business-state deviations against target states and tolerances. It applies bounded proportional corrections and ranks deviations using an explicit attention score:

`priority = 100 × impact × confidence × normalized_deviation ÷ effort`

The output is a proposal, not an executed intervention. Inputs must be measured and appropriately normalised by the caller; the score is an explainable ranking heuristic, not a probability or causal estimate. Every proposal remains subject to human approval.

## Evidence discipline

A deterministic result is not proof of general intelligence. A specialist is not autonomous merely because it has an agent name. A proposal is not an executed action. A generated asset is not verified business impact.

The independent orchestrator currently runs four deterministic specialists in parallel, resolves their evidence references through a supervisor and returns internal recommendations. It does not call a language model, mutate records or perform external actions. The operational control kernel proposes bounded corrections from supplied metrics; it does not connect to live business systems or execute those corrections.

The model-backed conversational, sales and planning endpoints are disabled. A native model-free dialogue kernel is available through `respondToUser()`; it can answer supported questions about workspace responsibilities and receivables assessments using supplied records, with evidence references and explicit limits. It does not provide unrestricted general conversation or external-world knowledge. The shared operating cycle is implemented in `engine/intelligence-cycle.js`. The new self-model and adaptation primitives are not yet wired to live telemetry or a production policy lifecycle. They are testable core functions, not evidence of continuous self-evolution.

## Repository separation

- [Core intelligence](https://github.com/Vishn-AI/VishnAI): this repository.
- [Research](https://github.com/Vishn-AI/research): hypotheses, methods, experiments and results.
- [Website](https://github.com/Vishn-AI/website): public identity and product website.


## Evidence-gated policy evolution

`engine/operational-evolution.js` searches a bounded neighbourhood of operational policy thresholds using directly attributable, independently verified outcomes. It checks training/holdout evidence-reference separation, applies a false-positive ceiling, records the evaluator version and returns candidate policies for review. It does not mutate the live policy, train a foundation model, rewrite source code or establish continuous self-evolution. See `docs/research/evidence-gated-operational-evolution.md` for the hypothesis, prior work, limitations and required experiment.
