# NODUS Independent Intelligence Runtime

## What NODUS owns

NODUS owns the supervisory planner, specialist registry, dependency graph, task state, permission boundary, evidence checks, durable checkpoints, recovery leases, and deliverable persistence. A model provider is an interchangeable inference dependency; it is not the orchestrator or system of record.

NODUS does not claim to be an independently trained foundation model.

## Execution paths

### Public micro-work

`POST /api/public/work` accepts bounded user-supplied material and one of six tasks: analyze, summarize, compare, plan, extract, or classify.

Central Intelligence selects three registered specialists:

1. Evidence Analyst — separates source facts, inferences, assumptions, unknowns, risks, and next steps.
2. Quality Reviewer — challenges unsupported claims and missing caveats.
3. Deliverable Specialist — structures the final report from classified claims.

The final report is rendered by NODUS from structured claims. Every factual claim must contain an exact excerpt present in the supplied material. Each claim must appear in one compatible section. Invalid source claims fail closed. Public work is stateless, does not write to a customer workspace, and cannot execute external actions.

### Persistent workspace intelligence

Authenticated workspaces can submit general business material through `POST /api/customer/intelligence/work`. It uses the same three-specialist workflow as public micro-work, but stores the input snapshot, validated plan, per-agent checkpoints, execution steps, and final report as a workspace-owned draft asset.

- `GET /api/customer/intelligence/jobs` returns workspace-scoped job history and recovery state.
- `GET /api/customer/intelligence/assets` returns workspace-scoped deliverables.
- `POST /api/customer/intelligence/jobs/recover` resumes an interrupted job from passing checkpoints after its lease becomes stale.

The report remains a draft until a human reviews it. No external side effect is enabled by this workflow.

### Customer sales operating cycle

`POST /api/customer/sales/agent/operate` runs a tenant-scoped operating cycle using workspace leads, activities, outcomes, and business profile data. Registered workstreams include pipeline diagnostics, opportunity strategy, customer continuity, and revenue review.

When a configured model adapter is available, the supervisory planner and model-backed specialists can run. Without provider configuration, supported deterministic workstreams remain available and are labelled deterministic. The system must never report a deterministic run as model-backed.

### Durable execution and recovery

Each customer operating job stores:

- The immutable input snapshot used for the run.
- The supervisory task plan.
- A lease token and heartbeat.
- A checkpoint for each task, including attempts, output, verification receipt, and timestamps.
- Specialist deliverables with provenance and review status.

Task progress is persisted as execution proceeds. Only a successful checkpoint with a passing verification receipt can be restored. Recovery is workspace-scoped, uses a compare-and-swap lease, and waits for a stale heartbeat before claiming an interrupted job. Current stale-lease threshold: 20 minutes. Recovered tasks do not rerun if their verified checkpoint is valid.

Recovery endpoint: `POST /api/customer/sales/agent/jobs/recover` with the workspace-owned `job_id`.

## Data boundaries

- Public micro-work: transient input, transient output, no workspace persistence.
- Customer operating jobs: D1 workspace-scoped jobs, task checkpoints, steps, and assets.
- Supabase event-driven intelligence: a separate deterministic SQL subsystem with five operational asset types. It is not the same runtime as the Cloudflare customer-agent orchestrator.

## Provider configuration

Inference is an explicit, replaceable dependency. The runtime supports an explicitly selected non-Meta Qwen model through the Cloudflare AI binding, or an external OpenAI-compatible provider. There is no silent provider fallback.

The repository explicitly selects `NODUS_MODEL_PROVIDER=cloudflare-workers-ai` and `NODUS_MODEL_NAME=@cf/qwen/qwen3.8-27b` with the `AI` binding. This is a non-Meta inference dependency, not the NODUS orchestrator. An external OpenAI-compatible provider can instead be selected with `NODUS_MODEL_API_KEY`, `NODUS_MODEL_NAME`, optional `NODUS_MODEL_BASE_URL` (default `https://api.openai.com/v1`) and `NODUS_MODEL_PROVIDER`. External credentials take precedence when both provider paths are explicitly configured. The adapter rejects model/provider identifiers containing `meta` or `llama`. If the explicitly selected provider is unavailable or invalid, provider-backed public and general workspace intelligence fail closed. Supported deterministic sales workstreams may still run and are explicitly labelled deterministic.

NODUS owns planning, agent roles, permissions, task state, dependency scheduling, lease-fenced checkpoints, recovery, verification and deliverable persistence. The provider supplies inference only; it does not own the agent system.

Automated tests mock inference. No live model request was made during this verification run. Live inference is metered and must be tested only with the account owner's authorization. Never put provider credentials in source control or chat messages.

## Deployment separation

- Production Pages D1: `nodus-official`.
- Preview Pages D1: `nodus-preview` (isolated from production).
- The preview database has the current D1 schema through migration 0023.
- Production D1 migrations 0021 and 0023 have been applied. The production database still has no provisioned customer accounts, workspaces, operating jobs or deliverable assets.

The preview binding must remain isolated. Do not test preview jobs against the production D1 database.

## Current verification and release blockers

Automated verification covers the Worker build, source checks, D1-backed integration tests, provider adapter, specialist orchestration, evidence validation, incremental checkpoints, and recovery semantics.

The following are not yet proven in production:

1. A real provider-backed run using configured production secrets.
2. A complete customer workspace with authorized membership and business data.
3. External integrations and their permissions.
4. Continuous background operation, stale-job monitoring, and recovery alerts.
5. Customer acceptance of deliverables and measured business outcomes.

The production D1 database currently has no provisioned customer accounts, workspaces, operating jobs, or deliverable assets. Do not claim active customer operations until a real workspace has been provisioned and an end-to-end run has been verified.

The separate Supabase demonstration workspace contains synthetic records. Its asset-refresh SQL defect was fixed and five derived operational assets were generated, but the demonstration workspace has no organization membership or commitment records. It is not evidence of a live customer deployment.
