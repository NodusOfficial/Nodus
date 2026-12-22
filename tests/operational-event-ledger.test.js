import test from "node:test";
import assert from "node:assert/strict";
import { normalizeOperationalEvent, sameOperationalEvent, appendOperationalEvent } from "../engine/operational-event-ledger.js";
const sample = (overrides = {}) => ({
  id: "evt-1", workspace_id: "ws-1", idempotency_key: "source:invoice:42:v1",
  event_type: "invoice.observed", entity_type: "invoice", entity_id: "inv-42",
  source_type: "accounting_import", source_ref: "import-2026-12-22",
  observed_at: "2026-12-22T10:00:00.000Z", valid_from: "2026-12-22T10:00:00.000Z",
  payload: { amount_minor: 12000, currency: "USD", details: { status: "open", number: 42 } }, ...overrides
});
test("normalises event time and canonicalises payload key order", () => {
  const event = normalizeOperationalEvent(sample(), "2026-12-22T11:00:00.000Z");
  assert.equal(event.recorded_at, "2026-12-22T11:00:00.000Z");
  assert.equal(event.payload_json, '{"amount_minor":12000,"currency":"USD","details":{"number":42,"status":"open"}}');
});
test("rejects incomplete, invalid, oversized and self-superseding events", () => {
  assert.throws(() => normalizeOperationalEvent(sample({ source_ref: "" })), /requires/);
  assert.throws(() => normalizeOperationalEvent(sample({ observed_at: "yesterday" })), /valid timestamp/);
  assert.throws(() => normalizeOperationalEvent(sample({ valid_to: "2026-12-22T09:00:00Z" })), /later than valid_from/);
  assert.throws(() => normalizeOperationalEvent(sample({ supersedes_event_id: "evt-1" })), /cannot supersede itself/);
  assert.throws(() => normalizeOperationalEvent(sample({ payload: { blob: "x".repeat(33000) } })), /32 KiB/);
});
test("same event replay is content-sensitive and ignores recording time", () => {
  const a = normalizeOperationalEvent(sample(), "2026-12-22T11:00:00Z");
  const b = normalizeOperationalEvent(sample({ payload: { currency: "USD", details: { number: 42, status: "open" }, amount_minor: 12000 } }), "2026-12-22T12:00:00Z");
  assert.equal(sameOperationalEvent(a, b), true);
  assert.equal(sameOperationalEvent(a, normalizeOperationalEvent(sample({ payload: { amount_minor: 13000 } }))), false);
});
test("D1 append is idempotent and verifies stored state after writing", async () => {
  const rows = new Map();
  const db = { prepare(sql) { return { bind(...args) { return {
    async run() {
      if (sql.startsWith("INSERT")) {
        const [id, workspace, key, event_type, entity_type, entity_id, source_type, source_ref, observed_at, recorded_at, valid_from, valid_to, supersedes_event_id, payload_json] = args;
        const mapKey = workspace + "|" + key;
        if (!rows.has(mapKey)) rows.set(mapKey, { id, event_type, entity_type, entity_id, source_type, source_ref, observed_at, valid_from, valid_to, supersedes_event_id, payload_json });
      }
    },
    async first() { return rows.get(args[0] + "|" + args[1]) || null; }
  }; } }; } };
  const first = await appendOperationalEvent(db, sample(), "2026-12-22T11:00:00Z");
  const replay = await appendOperationalEvent(db, sample(), "2026-12-22T12:00:00Z");
  assert.equal(first.status, "accepted_or_replayed");
  assert.equal(replay.status, "accepted_or_replayed");
  await assert.rejects(() => appendOperationalEvent(db, sample({ payload: { amount_minor: 1 } }), "2026-12-22T13:00:00Z"), { code: "OPERATIONAL_EVENT_IDEMPOTENCY_CONFLICT" });
});
