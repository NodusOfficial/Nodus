# Independent intelligence contract

## Product boundary

Vishn is the shared intelligence system. Sesha and future Vishn products are domain applications that provide their operating data, capabilities and authority policy to this core. They must not implement competing intelligence engines.

The runtime in this repository does not depend on a chatbot, hosted language model, inference API or prompt. Model-backed conversational, sales and planning endpoints are disabled. A deterministic system is not automatically general intelligence; the scope of every capability must remain explicit and testable.

## Operating cycle

The shared operating cycle is exposed as `runIntelligenceCycle` from `core/index.js`.

1. **Observe:** accept workspace-scoped evidence, signals and commitments.
2. **Represent:** validate identifiers, timestamps and evidence references; preserve the supplied world state.
3. **Detect:** identify overdue commitments and explicit signals only when they have valid evidence references.
4. **Prioritise:** rank candidates and select a constrained portfolio under resource limits.
5. **Assign:** match each selected item to a registered specialist capability with both `run` and `verify` functions.
6. **Authorise:** apply the fail-closed action policy. Unknown action types are never implicitly authorised.
7. **Execute:** execution is opt-in and occurs only through a registered specialist.
8. **Verify:** a successful specialist return is not completion. Only an independent `verify` result with `verified: true` marks work verified.
9. **Report:** return a structured trace, evidence references, policy result and explicit status.

## What the current implementation does not do

- It does not infer arbitrary natural-language intent.
- It does not connect to customer systems by itself.
- It does not persist memory without a persistence adapter.
- It does not autonomously execute external actions.
- It does not establish causal effects from correlation.
- It does not prove general intelligence or superiority over other systems.

## Extension contract

A product adapter supplies authenticated workspace data, explicit policy, registered specialists and persistence. A specialist must declare a narrow capability and implement both `run(input)` and `verify(input)`. Its verification must check an authoritative postcondition, not merely echo the execution result. External actions remain blocked unless the policy and action-specific authorisation permit them.

## Evaluation

Every capability requires:
- deterministic fixtures with known expected outcomes;
- missing, contradictory and malformed evidence cases;
- permission-denial and kill-switch tests;
- execution timeout, retry and idempotency tests;
- independent postcondition verification;
- measured false-positive, false-negative, calibration and resource-cost results.

A green unit test establishes only that the tested contract behaves as specified. It is not evidence of business impact.

## Runtime model exclusion

The runtime boundary covers the full application path, not only the new core function:

- Conversational, sales-copilot and planning model endpoints return a disabled response.
- Dataset profiling uses deterministic completeness, uniqueness, type and numeric-range rules; it does not call Workers AI.
- The legacy supervised-agent entry point delegates to the deterministic operating cycle and ignores model adapters.
- Health metadata does not require or advertise an external model binding.

The application may still contain historical research notes or tests describing former model-backed experiments. Those are not runtime dependencies. New product features must use the shared Vishn core or a reviewed deterministic domain module; they must not introduce a model endpoint as a shortcut.
