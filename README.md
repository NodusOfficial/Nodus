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


## Isolated learning laboratory

The one-to-one teacher-learning system lives under `engine/learning/`. It is deliberately separated from production inference:

- `TrainingEngine` runs an eight-stage cycle: assess, teach, question, implement, test, evaluate, consolidate and reassess.
- External teacher adapters are used only to propose lessons and critiques. Vishn compiles candidate skill policies and evaluates them with its own deterministic interpreter, held-out tasks, cross-domain regression checks and delayed-retention tests.
- Accepted changes are versioned laboratory skill policies with parent hashes and rollback lineage. They do not silently change the production runtime or the constitutions.
- `LearningStore` is an event-sourced store with a SHA-256 hash chain. It supports local file storage, in-memory tests and Cloudflare Durable Object SQLite storage.
- Teacher credentials and explicit token prices are required before any paid call. The engine enforces daily, per-session and per-call limits. Provider outputs are untrusted training inputs, not authority.

### Persistent scheduled runtime

A separately deployable Cloudflare Worker and SQLite Durable Object are defined in `workers/vishn-learning-runtime.js` and `wrangler.learning.toml`. The runtime exposes authenticated status, session inspection, capability history, manual lesson intake, pause/resume and tick endpoints. Its scheduled trigger runs every 15 minutes.

Deploy separately from the public website:

```bash
npx wrangler deploy --config wrangler.learning.toml
npx wrangler secret put VISHN_LEARNING_ADMIN_TOKEN --config wrangler.learning.toml
```

Configure external teacher secrets only if paid teacher calls are intended:

- `ANTHROPIC_API_KEY`, `VISHN_TEACHER_A_MODEL`, `VISHN_TEACHER_A_INPUT_USD_PER_MTOK`, `VISHN_TEACHER_A_OUTPUT_USD_PER_MTOK`
- `OPENAI_API_KEY`, `VISHN_TEACHER_B_MODEL`, `VISHN_TEACHER_B_INPUT_USD_PER_MTOK`, `VISHN_TEACHER_B_OUTPUT_USD_PER_MTOK`

The Worker is deployed at `https://vishn-learning-runtime.dhairytopia.workers.dev`. Its public `/health` endpoint has been checked successfully; administrative endpoints require the Cloudflare secret `VISHN_LEARNING_ADMIN_TOKEN`. The scheduled trigger runs every 15 minutes. The deployed default keeps `VISHN_TEACHER_AUTORUN=false`; set it to `true` only after credentials, model names and price tables are configured and the budget is accepted. The default budget ceiling is USD 0.05 per day, USD 0.05 per session and two calls per day. No Anthropic or OpenAI teacher credentials are currently configured, so external teacher calls are not running. The worker does not create credentials, pay for APIs, or deploy itself.

Admin endpoints (Bearer token required): `/status`, `/sessions`, `/sessions/:id`, `/capabilities`, `POST /tick`, `POST /lesson`, `POST /pause`, and `POST /resume`. `GET /health` is a minimal public health check.

### Current learning boundary

This is a real, bounded skill-learning laboratory—not a trained foundation model, not general intelligence, and not evidence of parity with Claude or GPT. Its current executable learning domain is a small symbolic list-transformation DSL. The external teacher adapters can be configured, but the scheduled worker is not deployed by a repository commit. A Cloudflare deployment, admin secret and (for external teaching) provider credentials are still required. Production business operations remain a separate system and must not depend on unverified laboratory skill changes.


## Genesis construction runtime

`engine/genesis.js` provides a bounded construction lifecycle: inspect the current system, plan dependency-ordered work, construct isolated source candidates, test them, obtain independent evaluation and archive evidence. It can stage verified candidates through a host adapter, but it never merges or deploys them.

`engine/nature.js` implements a transition-admissibility gate. It rejects undeclared transitions, authority expansion, budget overruns, unsafe source targets, protected-foundation changes, unapproved consequential effects, unsupported claims and self-certification. This makes the safety proposal executable at the state-transition boundary rather than relying on prompts.

The current Genesis runtime is an orchestration kernel, not a general intelligence. Planning, code construction, sandboxing, independent evaluation and durable archival are host adapters that still need production implementations. The in-process gate is not a security boundary by itself; production enforcement requires process isolation, least-privilege infrastructure controls and server-side authorization.
