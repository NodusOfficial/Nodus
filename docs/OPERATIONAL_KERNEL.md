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

This version does not connect to accounting systems, contact customers, post journal entries, issue refunds, amend contracts or claim that an issue has been resolved. It produces review-ready operation plans. External execution requires separately implemented adapters, tenant authorization, approval checks, idempotency and post-action verification.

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
