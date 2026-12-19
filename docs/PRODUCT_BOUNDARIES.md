# Vishn Operations — Product boundaries

## Product

Vishn Operations is a model-independent business-operations analysis tool. Its initial capability reviews normalized invoice, payment, contract and commitment records and returns evidence-linked exceptions for human review.

## Current capabilities

- Detect overdue recorded receivables.
- Identify payments that cannot be matched to supplied invoices.
- Detect potential duplicate invoices using customer, invoice number and currency.
- Identify contract renewals within a configurable review window.
- Identify overdue operational commitments.
- Route findings to deterministic, task-specific specialist modules.
- Verify that evidence references point to supplied source records.
- Import JSON datasets or CSV exports for each record type.
- Export a structured analysis report.

## Explicit exclusions

The current product does not:

- Connect to accounting, banking, email, CRM or ERP systems automatically.
- Initiate payments, refunds or collections.
- Contact customers or suppliers.
- Change source records.
- Authenticate the underlying source documents.
- Determine legal enforceability or accounting treatment.
- Guarantee collection, revenue or loss prevention.
- Provide an audit opinion.

The browser-based product processes imported files locally. It does not send uploaded business records to a model provider or Vishn AI server. This statement must be rechecked if the implementation later adds remote processing, telemetry or persistence.
