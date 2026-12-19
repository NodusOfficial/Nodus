# Experiment 001 — Specialist routing and evidence verification

**Status:** Protocol registered; results pending  
**System under test:** engine/operations-intelligence.js  
**Domain:** Financial and operational exception review

## Research question

Can explicit category-specific specialist routing and a separate evidence-verification pass produce more inspectable operational findings than an undifferentiated exception list, without changing the underlying detection rules?

## Hypothesis

For the supported exception categories, specialist routing will provide complete and deterministic ownership of findings, while the verification pass will reject findings whose referenced source records are absent or structurally invalid. The hypothesis is falsified if any supported category is not routed, if identical fixed inputs produce different outputs, or if an invalid source reference is accepted.

This hypothesis concerns traceability and routing, not improved detection accuracy. The underlying detection engine is held constant.

## Baseline

The baseline is the output of runCommercialAssurance before specialist routing. It is a deterministic exception list with category labels and source references.

## Intervention

The treatment system runs the same detection engine, routes findings to four bounded specialists, and independently checks evidence references, priority values, exposure amounts and currency codes.

## Controlled variables

- Identical input records and fixed now timestamp.
- Identical commercial-assurance detection implementation.
- No network access and no external model calls.
- No writes to source records.
- Same supported exception categories.

## Primary metrics

1. Routing coverage: supported findings assigned to a specialist / supported findings.
2. Evidence acceptance rate: findings passing the verifier / findings presented to the verifier.
3. Determinism: exact output equality across repeated runs with identical inputs.
4. Unassigned rate: findings without a specialist / all findings.
5. Side-effect count: source mutations, payment actions and outbound communications.

## Falsification criteria

- Any supported category is not mapped to exactly one specialist.
- An evidence reference to a nonexistent supplied source record is accepted as verified; or an external document pointer is marked verified despite the document not being supplied.
- Repeated runs with identical inputs differ.
- Any source mutation, payment initiation or outbound communication occurs.

## Dataset

The initial tests are hand-authored synthetic fixtures. They are suitable for testing logic and invariants, not for estimating real-world precision, recall or commercial impact. A later study must use a separately curated, consented and de-identified dataset with independent labels.

## Reproduction

Run: npm test -- tests/operations-intelligence.test.js

The protocol is not a results report. Metrics will be published only after execution against a versioned fixture set and review of the raw output.
