# Vishn Operations — Product boundaries

## Product

Vishn Operations is the first model-independent business-operations product from Vishn AI. Its initial workbench analyses local CSV exports for leads, invoices, payments, contracts and commitments, then runs four deterministic specialist agents under a central supervisor.

## Current capabilities

- Import CSV records locally in the browser.
- Detect receivable and payment exceptions using deterministic, currency-safe rules.
- Identify overdue lead follow-ups, missing next actions and missing stages.
- Identify contract renewal windows and overdue commitments.
- Rank opportunities using explicit urgency and completeness signals.
- Run four bounded specialists concurrently and isolate specialist failures.
- Verify that retained findings reference records supplied to the run.
- Produce a coordinated operating brief and source-linked specialist work products.
- Export the structured run report.

## Explicit exclusions

The current product does not:

- Connect to accounting, banking, email, CRM or ERP systems automatically.
- Initiate payments, refunds or collections.
- Contact customers or suppliers.
- Change source records.
- Authenticate bank settlement, contract signatures or customer communications.
- Infer probability of winning an opportunity.
- Determine legal enforceability or accounting treatment.
- Guarantee collection, revenue or loss prevention.
- Provide an audit opinion.
- Learn new rules or modify its own intelligence from experience.

The public workbench processes imported files locally. It does not send file contents to a model provider or Vishn AI server. The specialist runtime uses deterministic domain logic and makes zero external model calls. The deployment has no Workers AI binding; legacy model-dependent endpoints return HTTP 410 before inference, even if a model binding is injected. All proposed actions require human review.

## Evidence boundary

The supervisor verifies that each retained source reference resolves to a record supplied to the run. This does not authenticate the original document or establish that the supplied data is complete or true. Synthetic demonstrations are not customer evidence.

## Deployment boundary

The browser workbench is an analysis and work-product preparation tool. The authenticated workspace, tenant isolation, persistence, external integrations and authorised execution require separate security and operational validation before live customer use.
