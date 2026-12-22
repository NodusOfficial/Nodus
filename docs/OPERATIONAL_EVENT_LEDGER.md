# Operational event ledger

The \`engine/operational-event-ledger.js\` module defines a validated append boundary for business events.

## Data model

Each event is tenant-scoped and records source identity, observation time, system recording time, business-valid interval, entity identity, typed event, canonical JSON payload, optional supersession link and a workspace-scoped idempotency key.

The distinction between \`observed_at\`, \`recorded_at\`, and \`valid_from\` is deliberate. A late-arriving record can describe an earlier business fact without pretending the system knew it earlier. Corrections are new events; prior events are not overwritten.

## Write semantics

\`appendOperationalEvent(db, input)\` uses a D1-compatible binding, inserts with a workspace-scoped idempotency constraint, then reads the row back. Replaying the same key and same event content is safe. Reusing a key for different content throws a conflict. The authenticated API layer must supply the verified workspace ID.

## Boundaries

This is a durable event ledger primitive, not a complete event-sourced business twin. It does not yet rebuild commitments, invoices, tasks or forecasts from the ledger; it does not authenticate source systems, validate webhook signatures, resolve conflicting facts, or run scheduled ingestion. Apply the migration and verify it in a non-production D1 database before production use. No customer data is migrated automatically.
