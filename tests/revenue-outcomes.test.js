import test from "node:test";
import assert from "node:assert/strict";
import { validateRevenueOutcome, buildRevenueOutcomeSummary } from "../engine/revenue-outcomes.js";

test("revenue outcome validation normalises ISO currency and timestamps", () => {
  const r = validateRevenueOutcome({
    outcome_type: "won", currency: "eur", idempotency_key: "deal-12345678",
    occurred_at: "2026-12-20T10:00:00Z", recorded_value: "1250.5", evidence_note: "Signed order form"
  });
  assert.equal(r.ok, true);
  assert.equal(r.value.currency, "EUR");
  assert.equal(r.value.recorded_value, 1250.5);
  assert.equal(r.value.occurred_at, "2026-12-20T10:00:00.000Z");
});

test("revenue outcome validation rejects invalid type, currency, key, value and date", () => {
  const r = validateRevenueOutcome({ outcome_type: "made_up", currency: "EURO", idempotency_key: "x", occurred_at: "not-a-date", recorded_value: -5 });
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 5);
});

test("revenue outcome summary separates currencies and never invents conversion rates", () => {
  const items = [
    { outcome_type: "won", currency: "USD", recorded_value: 1000.125 },
    { outcome_type: "won", currency: "USD", recorded_value: 200 },
    { outcome_type: "renewed", currency: "EUR", recorded_value: 500 },
    { outcome_type: "lost", currency: "USD", recorded_value: 9999 },
    { outcome_type: "unknown_type", currency: "USD", recorded_value: 10 }
  ];
  const s = buildRevenueOutcomeSummary(items);
  assert.equal(s.outcomes_recorded, 5);
  assert.equal(s.counts.won, 2);
  assert.equal(s.counts.renewed, 1);
  assert.equal(s.recorded_value_by_currency.USD, 1200.13);
  assert.equal(s.recorded_value_by_currency.EUR, 500);
  assert.equal(s.conversion_rate, null);
  assert.equal(s.provenance, "customer_operator_recorded_unverified");
});

test("revenue outcome summary rejects non-array inputs", () => {
  assert.throws(() => buildRevenueOutcomeSummary(null), /array/);
});
