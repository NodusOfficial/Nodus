# Vishn research supervisor: initial design and hypothesis

**Status:** executable research-control prototype  
**Date:** 22 December 2026  
**Novelty status:** unresolved; no novelty claim is made.

## Research question

Can a persistent intelligence improve its own research methods by using provenance-bearing observations, explicit falsification criteria, preregistered experiments and independent evaluation—without allowing the system that proposes a change to certify or deploy that change itself?

This question is narrower than general self-improvement. It addresses a central failure mode in adaptive systems: an apparent gain can be caused by leakage, an incomplete evaluator, a changed target definition, or feedback that is delayed or incorrectly attributed.

## Initial literature map

1. **Darwin Gödel Machine (Zhang et al., 2025; ICLR 2026).** Explores a growing archive of self-modified coding agents, using foundation-model proposals and benchmark evaluation. Relevant precedent for branching search and retaining variants; not evidence of general intelligence. https://arxiv.org/abs/2505.22954
2. **AlphaEvolve (Novikov et al., 2025).** Uses an evolutionary coding-agent pipeline and automated evaluators to improve algorithms. Relevant to candidate generation and objective feedback. https://arxiv.org/abs/2506.13131
3. **Towards end-to-end automation of AI research / The AI Scientist (Lu et al., Nature 2026).** Automates idea generation, code, experiments, analysis, manuscript preparation and review. Relevant to research lifecycle orchestration; it does not remove the need to validate each stage. https://doi.org/10.1038/s41586-026-10265-5
4. **A multi-agent system for automating scientific discovery / Robin (Ghareeb et al., Nature 2026).** Combines literature and data-analysis agents for hypothesis generation and experimental biology. Relevant to evidence-linked iterative hypothesis refinement. https://doi.org/10.1038/s41586-026-10652-y
5. **AutoResearchBench (Xiong et al., 2026).** Finds that scientific literature discovery remains difficult even for strong systems. This supports treating retrieval coverage and source quality as explicit evaluation targets. https://arxiv.org/abs/2604.25256
6. **Continual Reinforcement Learning by Planning with Online World Models (Liu et al., ICML 2025).** Studies continual adaptation and forgetting through online world models and planning. Relevant to the learning and memory side of the problem. https://proceedings.mlr.press/v267/liu25p.html
7. **Provenance Guided Incremental Learning Under Evolving Concept Definitions (Lamaakal, 2026 preprint).** Studies provenance-aware repair when the rules defining labels change. Relevant to versioned definitions and localized historical revision. https://arxiv.org/abs/2608.23893
8. **Detecting and Responding to Concept Drift in Business Processes (Yang, McClean and Donnelly, 2022).** Studies changing process structure and behaviour, including adaptation on artificial and real billing data. Relevant to the operational domain. https://doi.org/10.3390/a15050174

These works establish substantial prior art. Archives, evolutionary search, autonomous literature work, continual learning, provenance and drift adaptation are not new ideas by themselves.

## Proposed research direction

A candidate direction is **provenance-conditioned adaptation under delayed and changing operational feedback**.

The working hypothesis is:

> When an operational policy is updated only from outcomes with explicit provenance, direct attribution, stable target definitions and independently verified postconditions, the rate of harmful policy updates under delayed or contradictory feedback will be lower than for recency-only or reward-only adaptation, while retaining comparable task performance.

This is a hypothesis, not a discovery. Novelty remains unresolved pending a deeper search across continual learning, causal attribution, data provenance, process mining, safe reinforcement learning and evaluator co-evolution.

### Why this may matter

Operational feedback is not a clean reward stream. A payment arriving late may have several causes. A contract may be amended after a prediction was made. A customer may change the meaning of a commitment. A policy update can alter the labels attached to historical records. If the learner treats every observed success or failure as an unambiguous training signal, it can learn the wrong lesson.

The proposed mechanism separates:
- **observation provenance:** where the event or record came from;
- **semantic version:** which policy, contract or target definition applied;
- **causal attribution:** whether the action plausibly contributed to the outcome;
- **verification:** whether the postcondition was independently observed;
- **adaptation eligibility:** whether the evidence is fit to change a model or policy.

## Experimental programme

Compare at least four strategies under equal evaluation budgets:
1. no adaptation;
2. recency-weighted adaptation;
3. reward-only adaptation;
4. provenance- and attribution-gated adaptation.

Test synthetic environments with delayed outcomes, conflicting records, target-definition changes, recurring drift and missing evidence. Use held-out temporal and workspace splits. Measure false-update rate, task performance, calibration, recovery time, retained prior-task performance and compute cost. Include ablations for provenance, semantic versioning, attribution and independent verification.

Reject the hypothesis if the gated method does not reduce false updates, if performance degrades beyond a preregistered margin, if the effect disappears on held-out environments, or if the result cannot be independently reproduced.

## What is implemented now

`engine/research-supervisor.js` is a finite research controller. It:
- requests candidate hypotheses from a registered proposal adapter;
- retrieves literature and requires inspectable references;
- requires an experiment plan with a preregistration reference, baselines, metrics and stopping rule;
- runs only registered experiments within a finite budget;
- requires independent evaluation and evidence references;
- writes records to a durable archive adapter;
- can evaluate a proposed change to research strategy, scheduling, memory policy or evaluation method;
- never mutates source, constitution, authority or live methods.

It does not yet implement a literature crawler, hypothesis generator, experiment sandbox, scheduler, durable storage backend or model-training loop. Those are separate engineering tasks. The module is the orchestration contract, not a finished autonomous scientist.

## Safety and scientific controls

- A research proposal cannot certify its own result.
- Literature coverage is not treated as proof of novelty.
- The system records negative, failed and deferred experiments.
- Budgets and experiment counts are finite.
- Candidate changes are archived for separate review; no automatic deployment occurs.
- Core intelligence, constitutional rules and authority boundaries are outside the research loop.
- Any future self-modification requires reproducible benchmarks, held-out evaluation, rollback and a separate approval mechanism.

## Immediate next experiments

1. Build a literature retrieval adapter with deduplication, citation resolution and coverage evaluation.
2. Build a deterministic hypothesis generator from observed regression clusters and unresolved system limitations.
3. Build an isolated experiment runner with resource limits and immutable input snapshots.
4. Evaluate the four adaptation strategies above on a preregistered synthetic suite.
5. Replicate results across seeds and temporal shifts before making any novelty claim.
