// Vishn AI unified engine — typed persistent business memory.
// Kinds: fact (verified, sourced), assumption (unverified belief), forecast (projection),
// recommendation (advice incl. all AI output). Every entry carries source_kind, source_ref,
// confidence and timestamps. No-fabrication rules are enforced in code, not by prompt.
export const MEMORY_KINDS = ["fact", "assumption", "forecast", "recommendation"];
export const SOURCE_KINDS = ["founder", "data", "deterministic", "ai"];

const REF_REQUIRED_FOR_FACT = new Set(["founder", "data"]);

// Enforces the integrity rules. Returns {ok, entry, adjustments[]} or {ok:false, errors[]}.
export function validateMemoryEntry(input = {}, nowIso = new Date().toISOString()) {
 const errors = [], adjustments = [];
 const kindIn = String(input.kind || "").trim().toLowerCase();
 const sourceKind = String(input.source_kind || "").trim().toLowerCase();
 const subject = String(input.subject || "").trim().slice(0, 300);
 const content = String(input.content || "").trim().slice(0, 8000);
 const sourceRef = String(input.source_ref || "").trim().slice(0, 500);
 const confidence = Math.max(0, Math.min(1, Number(input.confidence)));
 let kind = MEMORY_KINDS.includes(kindIn) ? kindIn : null;
 if (!kind) errors.push("kind must be one of " + MEMORY_KINDS.join(", "));
 if (!SOURCE_KINDS.includes(sourceKind)) errors.push("source_kind must be one of " + SOURCE_KINDS.join(", "));
 if (!subject) errors.push("subject is required");
 if (!content) errors.push("content is required");
 if (!Number.isFinite(confidence)) errors.push("confidence must be a number between 0 and 1");
 if (errors.length) return { ok: false, errors };

 // No-fabrication rule 1: an unverified fact is not a fact. Downgrade to assumption.
 const verified = input.verified === true;
 if (kind === "fact" && !verified) { kind = "assumption"; adjustments.push("Unverified fact downgraded to assumption; supply verified=true plus a checkable source_ref to record a fact."); }

 // No-fabrication rule 2: AI output can never be recorded as fact or forecast; cap at recommendation.
 if (sourceKind === "ai" && (kind === "fact" || kind === "forecast")) {
  if (kind === "fact") kind = "assumption"; else kind = "recommendation";
  adjustments.push("AI-sourced entries cannot be facts or forecasts; kind capped accordingly. Deterministic verification is required to raise the kind.");
 }

 // No-fabrication rule 3: facts attributed to founder or data must carry a checkable source_ref.
 if (kind === "fact" && REF_REQUIRED_FOR_FACT.has(sourceKind) && !sourceRef) errors.push("facts attributed to founder or data require a non-empty source_ref");

 // No-fabrication rule 4: forecasts must carry a horizon.
 let validUntil = String(input.valid_until || "").trim();
 if (kind === "forecast" && !validUntil) errors.push("forecasts require valid_until (projection horizon)");
 if (validUntil && Number.isNaN(Date.parse(validUntil))) errors.push("valid_until must be an ISO timestamp");

 if (errors.length) return { ok: false, errors };
 return {
  ok: true, adjustments,
  entry: {
   id: input.id || null, kind, subject, content, source_kind: sourceKind, source_ref: sourceRef,
   confidence, verified: kind === "fact", status: "active", supersedes_id: input.supersedes_id || null,
   created_at: nowIso, updated_at: nowIso
  }
 };
}

export function memoryInsertStatement(entry) {
 return {
  sql: "INSERT INTO engine_memory (id, kind, subject, content, source_kind, source_ref, confidence, verified, status, supersedes_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
  args: [entry.id, entry.kind, entry.subject, entry.content, entry.source_kind, entry.source_ref, entry.confidence, entry.verified ? 1 : 0, entry.status, entry.supersedes_id, entry.created_at, entry.updated_at]
 };
}

// Filters used by the read API. kind/status/subject_prefix are optional.
export function buildMemoryQuery(filters = {}) {
 const where = ["status = 'active'"], args = [];
 if (filters.kind && MEMORY_KINDS.includes(filters.kind)) { where.push("kind = ?"); args.push(filters.kind); }
 if (filters.subject_prefix) { where.push("subject LIKE ?"); args.push(String(filters.subject_prefix).replace(/[%_]/g, "") + "%"); }
 if (filters.limit) args.push(Math.max(1, Math.min(200, Number(filters.limit))));
 return { sql: "SELECT id, kind, subject, content, source_kind, source_ref, confidence, verified, supersedes_id, created_at, updated_at FROM engine_memory WHERE " + where.join(" AND ") + " ORDER BY created_at DESC" + (filters.limit ? " LIMIT ?" : ""), args };
}

export const ENGINE_EXPORTS = { MEMORY_KINDS, SOURCE_KINDS, validateMemoryEntry, memoryInsertStatement, buildMemoryQuery };
