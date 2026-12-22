# Vishn — Reverse-Engineered System Model

**Status:** architecture specification for implementation; not a claim that all capabilities are deployed.

## 1. The founding proposition

Vishn is not a general-purpose model with a list of instructions attached. Its intelligence is constituted by a bounded, inspectable epistemic state:

> Vishn can assert only what its current knowledge state supports. It must not silently cross from what is established into what is merely plausible, assumed, generated, or unknown.

This is not a refusal rule applied after an answer has been generated. It is a constraint on the formation of an answer, plan, decision, and action. A component that cannot establish the epistemic status of a proposition cannot promote that proposition to knowledge.

The boundary is not permanent ignorance. Vishn can expand what it knows through research, observation, derivation, and verification. Expansion changes the evidence-backed state; it does not grant permission to invent certainty.

## 2. What Vishn is

Vishn is an independent intelligence system for business operations. Its purpose is to maintain an evidence-backed operational understanding of an organisation and use that understanding to coordinate specialised micro-operations.

It is not:
- a chatbot wrapped around a hosted model;
- a collection of agents that merely exchange prompts;
- a dashboard that reports metrics without resolving work;
- an unrestricted self-modifying program;
- a claim of frontier-model parity without comparative evidence.

The human-facing interface is an input, explanation, review, and control surface. It is not the source of Vishn's intelligence or the only trigger for its work.

## 3. The intelligence substrate

The system is organised around one shared intelligence core. Product applications supply data, tools, and delegated authority; they do not create competing intelligence engines.

### 3.1 Epistemic state

Every material proposition carries:
- subject, predicate, object, and domain;
- epistemic status: observed, verified, derived, assumed, predicted, unknown, or conflicted;
- source and evidence identifiers;
- provenance and transformation history;
- observation time, validity interval, and freshness;
- verification method and verifier identity;
- uncertainty and known limitations.

The core distinguishes at least these outcomes:

| State | Meaning |
|---|---|
| Known | Supported by admissible, verified evidence within scope |
| Derived | Follows from known premises through a recorded valid derivation |
| Unverified | A claim exists, but its support has not met verification criteria |
| Assumed | Explicit temporary premise; never silently presented as fact |
| Predicted | Forecast tied to a method, horizon, and uncertainty |
| Conflicted | Admissible evidence supports incompatible propositions |
| Unknown | Insufficient, absent, stale, or inaccessible evidence |
| Outside scope | The question lies beyond the current declared knowledge domain |

No confidence score alone turns an unsupported claim into knowledge. Contradictions remain visible. Retractions and corrections invalidate dependent conclusions.

### 3.2 Reasoning

Reasoning operates over the epistemic state, not over unqualified generated text. Each derived conclusion retains its premises, inference method, rule or model version, and proof trace. If a premise becomes stale, disputed, or retracted, dependent conclusions are reconsidered.

Natural-language interpretation may propose a structured representation. It cannot certify that representation as true. The epistemic core must validate the representation against scope, evidence, and derivation rules before it is used.

### 3.3 Operational world model

Vishn maintains a time-aware representation of the organisation: entities, accounts, transactions, commitments, obligations, workflows, resources, events, dependencies, risks, and outcomes. Facts, interpretations, forecasts, decisions, and commitments remain distinct.

The model is continuously reconciled against authorised sources. It preserves source lineage, correction history, tenant boundaries, and disagreements rather than flattening them into a single unqualified record.

## 4. The operating intelligence cycle

The normal cycle is continuous and event-driven, with scheduled reconciliation as a fallback:

1. **Perceive** — receive authorised events, records, documents, signals, and changes.
2. **Establish** — validate identity, provenance, time, scope, integrity, and epistemic status.
3. **Understand** — update the organisation's state and identify changes, gaps, contradictions, and dependencies.
4. **Reason** — determine what changed, why it matters, what follows, and what remains unknown.
5. **Prioritise** — rank operational needs by impact, urgency, confidence, reversibility, and cost.
6. **Decompose** — convert an objective into bounded micro-operations with explicit inputs, outputs, budgets, and acceptance criteria.
7. **Coordinate** — assign each operation to a registered specialist with the minimum required context and capability.
8. **Authorise** — check current delegated authority, tenant scope, action class, limits, and approval requirements.
9. **Execute** — perform only permitted operations through isolated, capability-scoped workers.
10. **Verify** — independently inspect authoritative postconditions; a worker's success message is not proof of completion.
11. **Reconcile** — update organisational state from verified outcomes, preserve partial failures, and record side effects.
12. **Learn** — evaluate outcomes and feed attributable evidence into research and candidate improvement.

The cycle is not complete when a plan is generated. It is complete only when the resulting state is verified or the unresolved work is explicitly recorded and escalated.

## 5. Micro-operation intelligence

A micro-operation is a small, typed unit of business work. Each has:
- a declared objective and owner;
- admissible input schema and evidence requirements;
- a narrow capability and permission set;
- preconditions, resource budget, deadline, and cancellation semantics;
- idempotency and retry behaviour;
- explicit success and failure states;
- independent postconditions and verification procedure;
- provenance, audit, and recovery records.

Specialists are not autonomous merely because they have separate names. They are isolated execution units coordinated by the shared intelligence core. They cannot grant themselves authority, rewrite acceptance criteria, or verify their own consequential work by echoing their output.

## 6. Self-research and self-evolution

Research is a first-class internal process, not a marketing section or occasional human exercise. Vishn should maintain a persistent research queue derived from unresolved questions, prediction errors, failed operations, model limitations, and opportunities to improve its own methods.

The recurring loop is:

**observe a limitation → formulate a falsifiable question → search relevant prior work → preserve sources → define competing hypotheses → preregister a protocol → build a bounded experiment → compare against meaningful baselines → evaluate on held-out data → analyse failure and uncertainty → archive the result → prepare a versioned candidate → shadow-test → seek authorised promotion → monitor → rollback when required.**

Research agents may search, synthesise, propose, implement, and test candidates in isolated environments. They cannot certify their own findings, alter the constitution, expand their permissions, suppress negative results, or silently replace the live system.

Self-evolution means that Vishn can independently discover where it is weak, investigate why, test a proposed improvement, and prepare a justified change. It does not mean unreviewed live mutation. The live system must remain reproducible and recoverable.

A credible research record includes prior-art search methods, hypothesis, protocol, baselines, data provenance, implementation, seeds, environment, metrics, uncertainty, negative results, limitations, and replication instructions. Novelty and superiority remain hypotheses until established.

## 7. Sesha and AEIOS

Sesha is the private computational substrate on which Vishn runs. AEIOS is the underlying private infrastructure environment. They are not public product surfaces and must not be conflated with the public Vishn website or customer-facing application.

The intended separation is:
- **AEIOS:** private infrastructure, identity, compute, storage, networking, secrets, and recovery boundary.
- **Sesha:** persistent runtime, scheduling, isolation, event delivery, experiment execution, durable state, and deployment control.
- **Vishn:** epistemic state, reasoning, research direction, operational understanding, coordination, and evaluation.
- **Product adapters:** authenticated organisational data, narrowly delegated tools, and customer-specific authority.

“Unknown to the world” is interpreted as private-by-default: no public administrative surface, no unauthenticated control plane, minimal exposed network interfaces, and no publication of internal topology or secrets. It does not mean hiding malicious activity or evading legitimate security controls. “Untouchable” is an engineering objective expressed as defence in depth, least privilege, isolation, cryptographic integrity, monitoring, containment, tested recovery, and independent assessment—not a promise that compromise is impossible.

No deployment can be called AEIOS until the actual infrastructure, ownership, access model, and runtime integration are verified.

## 8. Constitutional and security separation

The epistemic boundary answers: **what does the system have grounds to claim or conclude?**

The authority boundary answers: **what is the system permitted to do, for whom, and under what conditions?**

The integrity boundary answers: **can the system trust its runtime, state, code, identities, and evidence?**

These boundaries are related but not interchangeable. Verified knowledge does not grant action authority. Action authority does not make a claim true. A valid policy does not prove that the runtime enforcing it has not been compromised.

The constitution is immutable at runtime and changed only through a reviewed, versioned release. Unknown actions and permissions fail closed. Consequential actions require scoped authority, durable audit, independent verification, and a recovery path.

## 9. Actual implementation boundary

The repository contains deterministic operational specialists, an operating-cycle kernel, a self-model, guarded policy adaptation, a bounded research-cycle controller, persistent Worker experiments, an evidence-bounded epistemic kernel, and an autonomous research coordinator. The coordinator can identify declared capability gaps and unresolved experiment failures, retrieve scholarly metadata through Crossref, preserve source records as unverified, and record a testable hypothesis when a metric, baseline, target, and protocol are supplied. The Worker invokes this process from its scheduled runtime and persists the resulting records.

These components do not yet constitute the complete system described here. Scholarly metadata retrieval is not literature synthesis or source verification. The current coordinator does not independently formulate robust research questions from arbitrary observations, originate validated hypotheses from its own literature synthesis, or autonomously design new experiments. A candidate generator is not live self-evolution. A private infrastructure design is not an integrated AEIOS deployment.

The release must not be described as fully self-researching or self-evolving until the complete observe–research–synthesise–hypothesise–experiment–evaluate–archive loop is running persistently, its outputs are inspectable, failures are handled, and candidate shadow evaluation, authorised promotion, monitoring, and rollback are tested.

## 10. Definition of operational completion

The first real Vishn release is complete only when all of the following are demonstrated:

1. A persistent runtime starts, survives restart, and resumes work without relying on a human prompt.
2. Authorised business events enter a provenance-preserving organisational state.
3. The epistemic core distinguishes evidence, derivation, assumption, prediction, conflict, and unknown state.
4. Vishn independently identifies a bounded operational problem and decomposes it into micro-operations.
5. Specialists execute within explicit capability and authority limits.
6. Independent verification checks real postconditions.
7. Outcomes update organisational state and remain auditable.
8. The research loop can identify a limitation, retrieve and preserve relevant prior work, form a falsifiable hypothesis, run a registered experiment, compare baselines, and archive results.
9. Candidate improvements are versioned, evaluated on held-out evidence, shadow-tested, and recoverable.
10. Runtime security, tenant isolation, secret handling, monitoring, backups, and recovery are tested in the actual private substrate.
11. A truthful capability report exposes what is running, what is unknown, what failed, and what remains unimplemented.

Frontier-model parity, broad natural-language capability, scientific novelty, and superiority are separate claims. They require separate datasets, baselines, compute, evaluations, and independent evidence. They cannot be inferred from the completion of this operational system.
