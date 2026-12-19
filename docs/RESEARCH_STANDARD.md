# Vishn AI Research Standard

**Status:** Internal publication standard  
**Applies to:** Research notes, technical reports, evaluations and public scientific claims

## Purpose

Vishn AI studies the foundations and engineering of intelligent systems. Research must distinguish a hypothesis, an implemented mechanism, an observed result and a validated conclusion. A prototype is not a discovery. A benchmark score is not evidence of general intelligence. A plausible explanation is not a demonstrated mechanism.

## Required structure

Every substantial research note should include:

1. **Question.** State the precise question and why it matters.
2. **Prior work.** Identify relevant existing approaches and explain what remains unresolved.
3. **Hypothesis.** State a falsifiable proposition and competing explanations.
4. **Method.** Describe the architecture, algorithm, data, experimental conditions and implementation details.
5. **Evaluation.** Define baselines, metrics, controls, sample sizes and stopping criteria before interpreting results.
6. **Results.** Report measured outcomes, uncertainty, failures and negative results.
7. **Limitations.** State what the experiment cannot establish and where the method may fail.
8. **Reproducibility.** Provide code, configuration, data provenance and instructions where lawful and safe.
9. **Conclusion.** Limit claims to what the evidence supports.

## Evidence classes

Use explicit labels:

- **Concept:** an idea or proposed mechanism; not yet implemented.
- **Implemented:** code exists and can be inspected; behaviour may not yet be validated.
- **Tested:** defined tests pass under stated conditions.
- **Evaluated:** performance is measured against a documented baseline.
- **Replicated:** an independent run reproduces the result.
- **Externally validated:** an independent party has reviewed or reproduced the method and result.

Do not collapse these categories into a generic “proven” label.

## Evaluation principles

- Compare against strong, relevant baselines—not only a weak or absent baseline.
- Separate training, tuning and evaluation data.
- Avoid leakage between development and test sets.
- Report variance, uncertainty and failure distributions, not only best-case examples.
- Measure task completion and post-condition correctness, not just response quality.
- Track cost, latency, resource use and human review burden.
- Test distribution shift, adversarial inputs and incomplete evidence.
- Preserve experiment logs and exact software/configuration versions.

## Intelligence-system research

For claims about reasoning, learning, autonomy or generality, define the capability operationally. A system should be evaluated on held-out tasks and environments, with explicit success criteria and independent checks. Distinguish model capability from orchestration, tools, retrieval, memory, external services and human intervention.

A system that calls a foundation model is not thereby an independent foundation model. A system that completes a workflow is not thereby generally intelligent. Independence, speed and superiority claims require direct, reproducible comparisons.

## Publication policy

Do not publish fabricated citations, invented experiments, synthetic results presented as customer evidence, unsupported novelty claims or performance numbers without a documented protocol. Clearly label synthetic demonstrations and simulated data. Correct public errors and preserve a revision history.

The current research note on deterministic commercial assurance is an engineering record of a bounded implementation. It is not evidence that the broader intelligence research programme has solved general intelligence.
