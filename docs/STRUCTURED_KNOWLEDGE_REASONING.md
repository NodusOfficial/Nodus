# Structured Knowledge and Deduction

## Purpose

This experiment adds a native symbolic knowledge layer to Vishn. It represents
propositions explicitly, applies supplied inference rules, preserves derivation
provenance, and reports contradictions rather than silently selecting a side.

## Formal representation

A proposition is a tuple:

`(subject, predicate, object, polarity, confidence, source)`

A rule is a finite Horn-style implication with variables, for example:

`reports_to(x,y) ∧ reports_to(y,z) → indirectly_reports_to(x,z)`

Variables are unified across premises. A rule fires only when all premises match
known propositions. The engine iterates until it reaches a fixed point or a
declared resource bound.

## Guarantees

- Derived propositions retain the IDs of their supporting premises.
- Confidence of a derived proposition cannot exceed the weakest premise.
- Positive and negative propositions are both retained; contradictions are surfaced.
- Rule IDs must be unique and rules must have at least one premise.
- Inference is bounded by round and derivation limits.
- The engine does not claim that supplied facts are true.

## Limits

This is not a natural-language parser, a trained neural language model, or
general reasoning. It consumes normalised symbolic propositions. Its value is
that it provides an inspectable, testable knowledge-and-deduction substrate
which later language and perception components can populate and evaluate.

## Reproducibility

Run `npm test`. Tests cover variable unification, transitive deduction,
provenance, contradiction detection, fixed-point termination, validation, and
resource limits.
