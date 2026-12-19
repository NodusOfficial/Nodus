# Vishn Operational Intelligence Model (VOIM) — EXP-001

**Status:** executable research prototype; not a validated novel architecture.

VOIM is a small, LLM-free operational intelligence prototype. It represents a business as explicit state, commitments, dependencies, evidence and bounded actions. It plans micro-operations, executes them in a deterministic simulation, verifies state transitions, and updates a small policy memory from observed rewards.

This repository module is deliberately isolated from the production application. It does not modify production data, contact customers, send messages, access external services, or require an LLM.

## Research question

Can an explicit operational world model, evidence-linked planning and outcome-based policy adaptation improve task completion and reduce constraint violations in multi-step business-operation scenarios compared with a fixed-rule baseline?

This is a hypothesis, not a result.

## Run

Requires Python 3.10+ and only the standard library.

```bash
python -m unittest discover -s research/voim -p "test_*.py" -v
python research/voim/demo.py
python research/voim/experiment.py --episodes 100 --seed 7
```

## Architecture

1. **Reality model** — typed commitments, dependencies, evidence and operational state.
2. **World-state analysis** — derives risk signals from explicit facts; missing facts remain unknown.
3. **Planner** — produces evidence-linked candidate micro-operations.
4. **Policy** — selects an operation using either fixed priorities or learned action values.
5. **Micro-operation agents** — execute bounded simulated operations.
6. **Verifier** — checks whether the expected state transition actually occurred.
7. **Adaptive memory** — updates action-value estimates only from verified outcomes.

## Safety and scope

- The executor is a simulator, not a live business integration.
- Actions are allowlisted and bounded.
- No LLM is called at runtime.
- No customer-facing communication is sent.
- No operation is treated as successful merely because an agent reports success.
- The policy learner is a simple experimental baseline, not a general learning system.
- A production system would require tenant isolation, authorization, audit logs, idempotency, rate limits, rollback, human approval and integration-specific verification.

## Experimental discipline

The experiment compares a fixed-priority policy with an adaptive policy on seeded synthetic episodes. It reports raw aggregate outcomes and does not assume that adaptation wins. Use multiple seeds, publish scenario definitions, inspect failures and add ablations before making performance claims.

A passing test suite proves only that these software contracts behave as tested. It does not prove scientific novelty, general intelligence, business value or superiority to foundation models.
