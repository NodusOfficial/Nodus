# NODUS Model Uno

**Version:** 0.1.0  
**Status:** First-party deterministic business-intelligence kernel; source implementation only until CI and deployed acceptance pass.

## Purpose

Model Uno is NODUS's canonical, first-party decision kernel for the supported business-operations domain. It composes NODUS-owned deterministic business logic and evidence checks. It does not need a hosted language model to calculate pipeline conditions, evaluate supported exceptions, challenge recommendations or determine whether an action is safe to propose.

This is a specialised business reasoning system, not a newly trained frontier-scale neural network or general-purpose language model.

## Runtime composition

- Central Intelligence controller
- Business Digital Twin
- Commercial and revenue analysis
- Commitment and activity evidence rules
- Independent recommendation verifier
- Workspace-scoped business memory and outcome records
- Explicit authority and human-approval boundaries

The `engine/model-uno.js` module is the stable entry point. Customer sales reviews call it through `engine/customer-sales.js`.

## Truth contract

1. Use only records loaded through the authenticated workspace scope.
2. Preserve missing and contradictory information; do not fill gaps with invented facts.
3. Distinguish observed facts, deterministic findings, hypotheses and recommendations.
4. Treat operational priority scores as heuristics, not calibrated win probabilities.
5. Independently re-check recommendations against their source records.
6. A proposed action is not an executed action.
7. A persisted task is not proof of a completed business outcome.
8. A recorded outcome is not proof that NODUS caused it.
9. Do not claim model training, autonomous self-improvement or self-modification unless separately implemented and measured.
10. Keep consequential external actions behind explicit permissions and human approval.

## Independence boundary

The canonical Model Uno decision path does not call Workers AI or another hosted language model. Optional language-model interpretation elsewhere in NODUS remains advisory and cannot override Model Uno's canonical facts, priorities, evidence or authority checks.

The public anonymous micro-workbench is a separate feature and currently uses the configured Workers AI inference service. Therefore, the whole NODUS product must not be described as completely independent of external models.

## Current capabilities

- Workspace-scoped pipeline review.
- Overdue follow-up and missing-next-step detection.
- Business-context and data-quality analysis.
- Evidence-backed recommendation verification.
- Deterministic revenue and outcome summaries where source data is sufficient.
- Internal task proposals subject to the existing approval and execution policy.
- Explicit insufficient-data and rejected-recommendation states.

## Explicit non-capabilities

Model Uno v0.1.0 does not provide general-purpose natural-language understanding independent of a language model, arbitrary external-system access, continuous observation of disconnected systems, customer communications, autonomous deal negotiation, employee assignment, payment processing, or guaranteed revenue outcomes.

It does not train itself or rewrite production rules. Verified outcomes can be collected for evaluation and future rule development. Any change to production reasoning must be versioned, tested, reviewed and reversible.

## Release gates

- [x] First-party kernel entry point added.
- [x] Customer sales review routed through Model Uno.
- [x] Independence and authority metadata exposed in the review response.
- [x] Tests added for evidence, insufficient data and declared limitations.
- [ ] Full repository syntax and test suites pass in CI.
- [ ] Production Worker and Pages deployment built from the reviewed commit.
- [ ] Live customer-sales response checked for Model Uno metadata.
- [ ] Deployed tenant-isolation, idempotency and read-after-write tests pass.
- [ ] First synthetic entitled workspace completes an end-to-end review with useful, source-linked deliverables.
- [ ] Human operator reviews and accepts the first paid pilot scope.

A source implementation is not a production launch. Do not sell capabilities that have not passed their corresponding release gates.