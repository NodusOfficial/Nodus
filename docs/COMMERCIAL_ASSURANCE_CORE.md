# Independent Commercial Assurance Core

## Purpose

The Commercial Assurance Core is a model-independent deterministic analysis engine for normalized business records. It identifies a narrow set of commercially meaningful exceptions:

- overdue receivables, net of supplied matched payments;
- receipts that cannot be allocated to a supplied invoice;
- payment totals that exceed an invoice face value;
- duplicate invoice identities within a workspace input set;
- contracts approaching renewal and recorded notice deadlines that have passed;
- overdue operational commitments that are not marked completed, verified or cancelled.

It does not need a language model. It uses explicit rules, date arithmetic and currency-safe calculations.

## Input contract

Call `runCommercialAssurance({ workspaceId, invoices, payments, contracts, commitments, now, renewalWindowDays })`.

The caller must load every record with an authenticated workspace/tenant predicate before calling the engine. The engine is pure and read-only. It does not connect to a database or perform writes.

Required normalized fields:

- Invoice: `id`, `amount`, `currency`, `issued_at`, `due_at`; optional `number`, `customer_id`, `status`.
- Payment: `id`, `amount`, `currency`, `received_at`; optional `invoice_id`.
- Contract: `id`, `renewal_at`; optional `notice_deadline_at`, `annual_value`, `currency`, `customer_id`, `status`.
- Commitment: `id`, `due_at`; optional `title`, `status`, `value_amount`, `currency`, `evidence_ref`.

The analysis rejects malformed records into diagnostics rather than filling missing facts. It limits each input collection to 50,000 records.

## Output and evidence

Every finding has a stable finding identifier, category, severity, deterministic priority score, summary, evidence record references, calculation, recommended resolution and explicit verification requirement. Findings remain open and require human review.

Amounts remain separated by ISO currency. An overdue receivable is computed as invoice face value less supplied matched receipts, floored at zero. Overpayment and unallocated cash are reported separately. Renewal value is a contract value exposed to a renewal decision, not a predicted loss. No amount is described as recoverable or lost without independent evidence.

## Safety and limitations

- This is not an audit opinion, statutory accounting control, legal interpretation, credit decision, regulated financial advice or proof of fraud.
- A record's status is accepted as supplied; the engine does not independently confirm bank settlement, contract execution or customer communications.
- Duplicate invoice detection is a candidate match based on customer identifier, invoice number and currency. It does not prove duplicate billing.
- Renewal windows are date-based alerts, not churn predictions.
- Currency conversion and cross-currency aggregation are deliberately absent.
- No external messages, payments, ledger changes or other consequential actions are executed.
- A production caller must enforce tenant isolation, access control, source provenance, retention and audit logging.

## Validation

The automated test suite covers arithmetic, multi-currency separation, duplicate candidates, unapplied receipts, overpayments, renewal notice deadlines, overdue commitments, malformed inputs and bounded input size.

A passing unit suite proves rule behavior against fixtures. It does not establish production accuracy, business ROI or superiority over competitors. Those require customer-authorised datasets and comparative evaluations.
