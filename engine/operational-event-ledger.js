const text = (value, max = 240) => typeof value === "string" ? value.trim().slice(0, max) : "";
const iso = (value, label, optional = false) => {
  if ((value === undefined || value === null || value === "") && optional) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new Error(label + " must be a valid timestamp.");
  return new Date(time).toISOString();
};
function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("Event payload must contain JSON values only.");
  return encoded;
}
export function normalizeOperationalEvent(input = {}, now = new Date()) {
  const workspaceId = text(input.workspace_id, 160), id = text(input.id, 160);
  const idempotencyKey = text(input.idempotency_key, 180), eventType = text(input.event_type, 100);
  const entityType = text(input.entity_type, 80), entityId = text(input.entity_id, 160);
  const sourceType = text(input.source_type, 80), sourceRef = text(input.source_ref, 500);
  if (!workspaceId || !id || !idempotencyKey || !eventType || !entityType || !entityId || !sourceType || !sourceRef) throw new Error("Event requires workspace_id, id, idempotency_key, event_type, entity_type, entity_id, source_type and source_ref.");
  if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) throw new Error("Event payload must be a JSON object.");
  const payloadJson = canonical(input.payload);
  if (payloadJson.length > 32768) throw new Error("Event payload exceeds the 32 KiB limit.");
  const recordedAt = iso(now instanceof Date ? now.toISOString() : now, "recorded_at");
  const observedAt = iso(input.observed_at, "observed_at");
  const validFrom = iso(input.valid_from || input.observed_at, "valid_from");
  const validTo = iso(input.valid_to, "valid_to", true);
  if (validTo && Date.parse(validTo) <= Date.parse(validFrom)) throw new Error("valid_to must be later than valid_from.");
  const supersedesEventId = text(input.supersedes_event_id, 160) || null;
  if (supersedesEventId === id) throw new Error("An event cannot supersede itself.");
  return { id, workspace_id: workspaceId, idempotency_key: idempotencyKey, event_type: eventType, entity_type: entityType, entity_id: entityId, source_type: sourceType, source_ref: sourceRef, observed_at: observedAt, recorded_at: recordedAt, valid_from: validFrom, valid_to: validTo, supersedes_event_id: supersedesEventId, payload_json: payloadJson };
}
const REPLAY_FIELDS = ["id", "event_type", "entity_type", "entity_id", "source_type", "source_ref", "observed_at", "valid_from", "valid_to", "supersedes_event_id", "payload_json"];
export function sameOperationalEvent(stored, incoming) {
  return REPLAY_FIELDS.every(field => (stored?.[field] ?? null) === (incoming?.[field] ?? null));
}
export async function appendOperationalEvent(db, input, now = new Date()) {
  if (!db || typeof db.prepare !== "function") throw new Error("A D1-compatible database binding is required.");
  const event = normalizeOperationalEvent(input, now);
  const sql = "INSERT INTO customer_operational_events (id, workspace_id, idempotency_key, event_type, entity_type, entity_id, source_type, source_ref, observed_at, recorded_at, valid_from, valid_to, supersedes_event_id, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(workspace_id, idempotency_key) DO NOTHING";
  await db.prepare(sql).bind(event.id, event.workspace_id, event.idempotency_key, event.event_type, event.entity_type, event.entity_id, event.source_type, event.source_ref, event.observed_at, event.recorded_at, event.valid_from, event.valid_to, event.supersedes_event_id, event.payload_json, event.recorded_at).run();
  const stored = await db.prepare("SELECT id, event_type, entity_type, entity_id, source_type, source_ref, observed_at, valid_from, valid_to, supersedes_event_id, payload_json FROM customer_operational_events WHERE workspace_id = ? AND idempotency_key = ? LIMIT 1").bind(event.workspace_id, event.idempotency_key).first();
  if (!stored) throw new Error("Event append could not be confirmed by read-after-write verification.");
  if (!sameOperationalEvent(stored, event)) {
    const error = new Error("Idempotency conflict: the key already identifies a different event.");
    error.code = "OPERATIONAL_EVENT_IDEMPOTENCY_CONFLICT";
    throw error;
  }
  return { status: "accepted_or_replayed", event: stored };
}
