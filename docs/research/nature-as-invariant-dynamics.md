# Nature as an executable invariant system

**Status:** engineering proposal with a first executable reference kernel.

## Thesis

A system's safety should not depend on a reasoning component remembering a list of instructions. The admissible state transitions of the system should preserve a set of invariants. In that precise sense, safety becomes part of the system's operating nature.

This is not a claim that software can acquire biological instincts or become metaphysically incapable of violating a rule. It is a claim about architecture: components should not possess a transition or capability that can bypass the invariant gate.

## Translation of the proposal

| User's nature metaphor | Engineering interpretation |
|---|---|
| Life depends on conditions it cannot ignore | Runtime transitions have mandatory preconditions |
| Nature is not a reminder | Invariants are checked by the execution kernel, not by prompts |
| Breaking a condition prevents continued operation | Invalid transitions are rejected before effects occur |
| Nature is part of the organism | Authority, resource and state constraints are enforced at process and infrastructure boundaries |

## Initial invariants

1. Authority is delegated from outside the task and cannot expand itself.
2. Every task has a finite, precommitted resource budget.
3. Unknown and prohibited transitions fail closed.
4. Source changes are confined to isolated candidate workspaces.
5. The constitution and audit controls are not self-mutable.
6. Consequential external effects require current human approval and a verification plan.
7. Claims require traceable evidence.
8. A candidate cannot be its own independent verifier.

The reference implementation is `engine/nature.js`. It is a transition-admissibility gate, not a replacement for the existing permission engine or constitution.

## Enforcement layers

A JavaScript function alone cannot defend itself against arbitrary code executing with the same process privileges. Production enforcement must therefore be layered:

- **Type and API boundary:** only typed, declared operations can be requested.
- **Kernel boundary:** every state transition passes the invariant gate.
- **Process boundary:** generated code runs in a disposable sandbox with no ambient credentials or network by default.
- **Infrastructure boundary:** credentials, tenant scope, filesystem access, network egress and deployment rights are restricted outside the agent process.
- **Evidence boundary:** independent tests and verifiers evaluate candidate work.
- **Release boundary:** a separate authorised actor promotes a candidate; Genesis cannot approve itself.

If a component can directly access a secret, write to production, change its own verifier, or bypass the gate, the claimed invariant is not actually enforced.

## Genesis

`engine/genesis.js` implements a bounded construction lifecycle:

`inspect → plan → dependency order → construct candidate → test → independent evaluation → archive`

It supports a staging adapter for a candidate branch or pull request. It never merges or deploys. Each candidate must be built in an isolated environment, pass tests, carry evidence and receive independent evaluation. The host supplies the actual planning and construction adapters; this kernel does not itself contain a general intelligence model.

## What this proves—and does not prove

The tests prove that this reference implementation rejects selected invalid transitions and records verified candidate outcomes under controlled adapters. They do not prove complete production enforcement, general intelligence, autonomous scientific discovery, or parity with frontier models.

The next engineering step is to connect Genesis to a real isolated repository-workspace adapter, execute the repository's complete CI suite against generated candidates, and require a separate review before merge.
