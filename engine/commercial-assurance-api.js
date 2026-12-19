import { runCommercialAssurance } from "./commercial-assurance.js";
import { handleGuestRenewal } from "./guest-renewal.js";
import { rateLimitGuestResearch } from "./website-intelligence.js";

const text = (value, limit = 1200) => typeof value === "string" ? value.replace(/\\s+/g, " ").trim().slice(0, limit) : "";
const RECORD_LIMIT = 5000;
const BODY_LIMIT = 2_000_000;
const FINDING_LIMIT = 2000;

async function digest(value) {
  const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), item => item.toString(16).padStart(2, "0")).join("");
}

function workerTrace(result, counts) {
  const findings = result.findings || [];
  return [
    { worker: "input_validation", status: result.summary.invalid_record_count ? "needs_review" : "completed", detail: "Validated " + Object.values(counts).reduce((sum, count) => sum + count, 0) + " normalized records; " + result.summary.invalid_record_count + " malformed record(s) were isolated." },
    { worker: "receivables_analysis", status: "completed", detail: result.summary.overdue_invoice_count + " overdue receivable exception(s) identified; amounts remain separated by currency." },
    { worker: "payment_reconciliation", status: "completed", detail: result.summary.unallocated_payment_count + " unallocated receipt(s), " + result.summary.duplicate_invoice_count + " duplicate invoice candidate(s), and " + findings.filter(item => item.category === "payment_reconciliation").length + " payment excess finding(s)." },
    { worker: "renewal_analysis", status: "completed", detail: result.summary.renewal_exposure_count + " contract(s) inside the configured renewal window." },
    { worker: "commitment_analysis", status: "completed", detail: result.summary.overdue_commitment_count + " overdue commitment(s) require owner review." },
    { worker: "verification_gate", status: "needs_review", detail: "Every finding remains open and requires human verification. No financial or external-system mutation was executed." }
  ];
}

export async function handleCommercialAssurance(request, env) {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: { allow: "POST", "cache-control": "no-store" } });
  const origin = request.headers.get("Origin");
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) return Response.json({ error: "Origin not allowed" }, { status: 403 }); }
    catch { return Response.json({ error: "Invalid origin" }, { status: 403 }); }
  }
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return Response.json({ error: "Commercial assurance persistence is unavailable." }, { status: 503 });
  if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) return Response.json({ error: "JSON required." }, { status: 415 });
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > BODY_LIMIT) return Response.json({ error: "Structured record payload exceeds the 2 MB limit." }, { status: 413 });
  let body;
  try {
    const raw = await request.text();
    if (raw.length > BODY_LIMIT) return Response.json({ error: "Structured record payload exceeds the 2 MB limit." }, { status: 413 });
    body = JSON.parse(raw);
  } catch { return Response.json({ error: "A bounded JSON payload is required." }, { status: 400 }); }

  const names = ["invoices", "payments", "contracts", "commitments"];
  const records = {};
  for (const name of names) {
    const value = body[name] ?? [];
    if (!Array.isArray(value)) return Response.json({ error: name + " must be an array." }, { status: 400 });
    records[name] = value;
  }
  const recordCount = Object.values(records).reduce((sum, list) => sum + list.length, 0);
  if (recordCount > RECORD_LIMIT) return Response.json({ error: "A guest run is limited to 5,000 total records. Split larger exports into smaller reviewed batches." }, { status: 413 });

  let limit;
  try { limit = await rateLimitGuestResearch(request, db, env, "commercial-assurance"); }
  catch (error) { return Response.json({ error: "Commercial assurance protection is unavailable.", diagnostic: env.NODUS_TEST_MODE ? text(error?.message, 240) : undefined }, { status: 503 }); }
  if (!limit.allowed) return Response.json({ error: limit.unavailable ? "A network identity is required for protected analysis." : "Commercial assurance limit reached. Try again later." }, { status: limit.unavailable ? 503 : 429, headers: limit.retryAfter ? { "retry-after": String(limit.retryAfter) } : {} });

  let result;
  try {
    result = runCommercialAssurance({
      workspaceId: "guest:" + globalThis.crypto.randomUUID(),
      ...records,
      now: body.now || new Date().toISOString(),
      renewalWindowDays: body.renewalWindowDays
    });
  } catch (error) {
    return Response.json({ error: text(error?.message, 240) || "The supplied records could not be analysed." }, { status: 422 });
  }
  const counts = Object.fromEntries(names.map(name => [name, records[name].length]));
  const payload = JSON.stringify({ ...records, now: body.now || null, renewalWindowDays: body.renewalWindowDays ?? 90 });
  const payloadHash = await digest(payload);
  const storedReport = {
    ...result,
    assessment_status: recordCount === 0 ? "insufficient_source_records" : result.status,
    findings: result.findings.slice(0, FINDING_LIMIT),
    total_findings: result.findings.length,
    findings_truncated: result.findings.length > FINDING_LIMIT,
    source_record_counts: counts,
    source_payload_sha256: payloadHash,
    raw_source_records_retained: false
  };
  const objective = text(body.objective, 1200) || "Assess supplied invoices, payments, contracts and operational commitments for overdue receivables, payment mismatches, duplicate billing candidates, renewal exposure and overdue commitments.";
  const context = "A deterministic, model-independent commercial assurance analysis ran against " + recordCount + " user-supplied normalized records. Raw records are not retained in the guest asset; findings retain record references and calculations.";
  const sourceSummary = [
    "STRUCTURED BUSINESS RECORDS — USER SUPPLIED",
    "Invoices: " + counts.invoices,
    "Payments: " + counts.payments,
    "Contracts: " + counts.contracts,
    "Commitments: " + counts.commitments,
    "Payload SHA-256: " + payloadHash,
    "Raw source records were not retained. The analysis preserves supplied record identifiers, findings and calculations."
  ].join("\\n");
  const internalRequest = new Request(new URL("/api/guest/renewal", request.url), {
    method: "POST",
    headers: { "content-type": "application/json", "origin": new URL(request.url).origin, "cf-connecting-ip": request.headers.get("CF-Connecting-IP") || "" },
    body: JSON.stringify({ asset_type: "business_work_assessment", objective, context })
  });
  const createdResponse = await handleGuestRenewal(internalRequest, { ...env, NODUS_GUEST_AI_ENABLED: "false" });
  const created = await createdResponse.json();
  if (!createdResponse.ok || !created.asset?.id) return Response.json({ error: created.error || "The analysis ran, but its operational asset could not be created." }, { status: createdResponse.status || 503 });

  const now = new Date().toISOString();
  const evidence = [{
    id: "src-" + payloadHash.slice(0, 20),
    title: "Normalized business record batch",
    content: sourceSummary,
    sourceType: "user_supplied_structured_records",
    status: "reported_unverified",
    recordCounts: counts,
    payloadHash,
    receivedAt: now
  }];
  const trace = workerTrace(storedReport, counts);
  const interpretation = {
    ...created.asset.interpretation,
    mode: "deterministic_commercial_assurance",
    inference_status: "not_required",
    commercial_assurance: storedReport,
    worker_trace: trace,
    operational_state: {
      ...created.asset.interpretation.operational_state,
      verification_status: "unverified",
      commercial_assurance: storedReport,
      findings: storedReport.findings,
      diagnostics: storedReport.diagnostics,
      requires_human_review: true,
      external_actions_executed: false,
      evaluation: {
        ...created.asset.interpretation.operational_state?.evaluation,
        model_mode: "deterministic_commercial_assurance",
        inference_status: "not_required",
        model_inference_used: false,
        observed_outcome: null,
        evaluation_status: "analysis_completed_outcome_not_yet_observed"
      }
    }
  };
  try {
    const saved = await db.prepare("UPDATE guest_operational_assets SET interpretation_json=?,evidence_json=?,evidence_ids_json=?,updated_at=? WHERE id=? AND expires_at>?")
      .bind(JSON.stringify(interpretation), JSON.stringify(evidence), JSON.stringify(evidence.map(item => item.id)), now, created.asset.id, now).run();
    if (!saved.meta?.changes) throw new Error("Persisted asset could not be updated with the commercial assurance result.");
  } catch (error) {
    console.error("NODUS commercial assurance persistence failed", text(error?.message, 180));
    return Response.json({ error: "Analysis ran, but the findings could not be attached to a persisted asset." }, { status: 503 });
  }
  return Response.json({
    ...created,
    asset: { ...created.asset, evidence, interpretation },
    commercial_assurance: storedReport
  }, { status: 201, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
