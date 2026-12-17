# NODUS continuous learning

## What this implementation does

The scheduled customer-sales Worker derives tenant-local experience from two evidence streams: commercial outcomes and public business-website observations. Commercial outcome rates use only independently source-verified outcomes. The public-source observer fetches the HTTPS website supplied in the workspace Business Profile, records a content-hash baseline, detects later changes, and retains bounded excerpts with source and timestamp provenance.

- `source_verified` outcomes are eligible for learning.
- `operator_recorded` outcomes remain visible as feedback volume but do not alter learned rates.
- `disputed` outcomes are excluded.
- Positive outcomes: won, renewed, expanded.
- Negative outcomes: lost, no_decision, contracted.
- Cohorts require at least five verified observations before comparison.
- A Beta(1,1) prior smooths small samples; Wilson intervals prevent a small apparent difference from being promoted as a strong signal.
- Comparisons are descriptive associations, never causal claims.

Each scheduled run persists a compact JSON snapshot in `customer_sales_learning_snapshots`. Public page baselines and changes are stored in `customer_intelligence_observations`. When Workers AI is available, it may propose durable business-memory entries only when it supplies an exact excerpt from a known observation. The normalizer checks the observation ID and exact excerpt before persistence. These entries are explicitly labelled `source_asserted`, retain the source URL and observation foreign key, and are passed into later analysis cycles. They are not promoted to independently verified facts. When the source page changes, prior `source_asserted` entries from that source are automatically marked `stale` and removed from active reasoning until new evidence supports a replacement. Independently verified entries are not invalidated by a website edit. All records are workspace-scoped and cascade on workspace deletion. The public observer rejects non-HTTPS URLs, IP literals, internal/local hostnames, non-standard ports, redirects, unsupported content types and oversized responses. It sends no cookies or credentials and treats page content as untrusted data.

## Current autonomy boundary

This is a real, scheduled evidence-acquisition and memory-update loop, not autonomous model retraining or unrestricted self-modification. It can notice changes on the workspace business website, extract source-bound claims, preserve them with provenance and use them in later reasoning. It can learn descriptive patterns from verified commercial outcomes. It does not silently change scoring thresholds, customer strategy, pricing, outreach, permissions, production code or deployments. The public website is the only external source automatically observed in this first version; additional sources require an explicit, reviewed source registry and consent.

## Evolution path

1. **Experience capture:** record decisions, evidence, actions, verification and outcomes with stable identifiers.
2. **Evidence quality:** distinguish observed facts, operator reports, external source verification and disputed records.
3. **Learning:** derive tenant-local patterns with minimum sample sizes and uncertainty.
4. **Evaluation:** test candidate policy changes against historical holdouts and fixed regression cases.
5. **Proposal:** produce versioned, reviewable change proposals with expected impact and rollback plans.
6. **Sandbox:** run generated code and policy candidates in isolated, resource-limited test environments.
7. **Promotion:** require explicit approval, passing tests, security checks and staged rollout.
8. **Monitoring:** compare post-release outcomes against the prior version and automatically roll back failed releases.

The system must not learn from its own unverified claims, treat correlation as causation, or rewrite production code based only on model confidence. A website statement is evidence that the publisher made that statement, not proof that the statement is true. Real customer-specific learning requires an active workspace with a correctly configured public website and actual commercial events. The current production runbook reports zero customer workspaces, so this loop cannot yet produce customer-specific real-world learning in production.


## Evidence-gated improvement control plane

The scheduled Worker now records recurring failure classes as workspace-scoped improvement signals. A single failure remains an observation. A proposal is opened only after the same failure class recurs, and proposals are idempotent per workspace and failure class.

Each proposal contains:
- A concise failure hypothesis and the observed failure class.
- A bounded change scope, not generated executable code.
- A validation plan with regression, tenant-isolation and reliability checks.
- A risk classification and an explicit human-approval requirement.
- A lifecycle state that can be reviewed and evaluated independently of the customer sales workflow.

The control plane stores evaluation records for later baseline-versus-candidate comparisons. It does not currently generate patches, execute candidate code, create GitHub pull requests automatically, merge code, deploy Workers, or alter production policies. Those steps require a separate isolated build runner and a review/approval boundary. This is intentional: the running customer Worker cannot grant its own code changes production authority.

The first connected signal classes are scheduled-worker failures, persisted-task verification failures, and AI-analysis failures. Raw customer content is not copied into the improvement evidence; only a bounded failure class and operational counters are stored. A deterministic fallback remains authoritative when AI analysis fails.


### Isolated candidate evaluation

A manual GitHub Actions workflow, `.github/workflows/improvement-candidate-evaluation.yml`, now provides the next safe stage for a human-prepared candidate branch. It checks out the trusted evaluator separately from the candidate, then runs syntax/contract checks, unit tests and the Worker build inside an ephemeral Node container with no network, no credentials, a read-only root filesystem and bounded CPU, memory and process count. The evaluation artifact records each check and its output.

The evaluator does not write to GitHub, open a pull request, approve a proposal, merge or deploy. A passing result is evidence for human review, not an authorization signal. The workflow is manually dispatched after this workflow file reaches the default branch.


### Investigation packets

Recurring improvement proposals now include a deterministic investigation packet. It maps a failure class to an allowlisted subsystem, plausible causes, repository files, regression tests, diagnostic steps and the evidence needed to confirm a root cause. Only bounded numeric counters are copied from the supplied evidence object; free-text stack traces, customer content, emails and arbitrary paths are not propagated into the packet. The packet is explicitly a hypothesis, not a confirmed diagnosis or generated patch.

### Validated-candidate review handoff

The manual candidate-evaluation workflow now has a review handoff. The operator supplies a candidate branch, a base branch and a proposal key. The workflow first executes the candidate in the isolated evaluator. Only if all checks pass does a final trusted step use a narrowly scoped workflow token (pull-requests: write, contents: read) to open a draft pull request. The candidate process never receives that token. Existing draft PRs for the same head/base pair are detected to avoid duplicates. The workflow never approves, merges or deploys.

The workflow must exist on the default branch before GitHub exposes it for manual dispatch. It still requires a human-prepared candidate branch: model-driven patch generation is not implemented by this change.
