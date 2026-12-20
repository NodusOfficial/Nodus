# Model-free Operational Intelligence Kernel

The operational kernel is the first executable core for Vishn's business-operations purpose.

## What it does

1. Runs deterministic commercial assurance over normalized invoices, payments, contracts and commitments.
2. Converts supported findings into bounded operation contracts.
3. Assigns a specialist worker based on explicit capability requirements.
4. Preserves resolved and unresolved source references.
5. Verifies the structure and authority boundaries of every generated operation plan.
6. Returns a prioritized operation queue and explicit execution limits.

## What it does not do

The kernel itself does not connect to accounting systems, contact customers, post journal entries, issue refunds, amend contracts or claim that an issue has been resolved. The persistent monitor now accepts authenticated workspace-scoped CSV imports, stores source rows and findings in Supabase, runs a five-minute server-side SQL monitoring cycle, supports manual workspace-scoped scans and retains scan history. It produces review-ready findings and deterministic specialist work plans, including worker assignment, bounded steps, acceptance criteria and authority limits. It detects overdue receivables, unmatched cash, payment excess, duplicate-invoice candidates, renewal windows and overdue commitments. The monitoring runtime is not an accounting API connector.

## Model independence

The kernel imports no language model SDK and makes zero model calls. It uses explicit rules, arithmetic, date logic, typed operation templates, capability matching and structural verification. This is a narrow, deterministic intelligence capability—not a claim of general intelligence.

## Run

```bash
node --test tests/operational-kernel.test.js
```

## Next engineering requirements

- Persist operation state with tenant-scoped database constraints.
- Add idempotent, permission-checked adapters for approved accounting and CRM actions.
- Verify resulting state against authoritative source systems.
- Measure resolution rate, false-positive rate, time-to-resolution and cost per verified outcome.
- Add new operational domains only with explicit data contracts and acceptance tests.
\n\n## Persistent monitoring runtime\n\nThe `/monitor` workbench requires an authenticated Vishn workspace. It imports `invoices.csv`, `payments.csv`, `contracts.csv` and `commitments.csv` into `operational_source_records` through an RLS-protected replacement RPC. `pg_cron` invokes `private.run_operational_monitor_cycle()` every five minutes. Findings and run history are retained in `operational_findings` and `operational_monitor_runs`. A workspace member can request an immediate scan through `run_operational_monitor_now`; source replacement requires editor access. Missing findings are marked `no_longer_detected`; the database constraint prevents marking an item resolved unless resolution evidence has been verified.\n\nThe runtime is persistent after the browser closes, but source data is only as current as the last CSV import. There is no direct accounting-provider sync or external action executor yet.\n