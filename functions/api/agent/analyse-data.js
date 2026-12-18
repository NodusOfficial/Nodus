import { isAdmin, json } from "../../_lib/admin.js";

export async function onRequestPost({ request, env }) {
  if (!isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);
  const db = env.LEADS_DB || env.NODUS_DB;
  if (!db) return json({ error: "Database is not configured" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const sourceId = String(body.source_id || "");
  if (!sourceId || sourceId.length > 80) return json({ error: "source_id is required." }, 400);
  try {
    const source = await db.prepare("SELECT id,name,columns_json,row_count FROM data_sources WHERE id=? AND status='ready'").bind(sourceId).first();
    if (!source) return json({ error: "Dataset not found." }, 404);
    const result = await db.prepare("SELECT record_json FROM data_records WHERE source_id=? ORDER BY row_number LIMIT 250").bind(sourceId).all();
    const rows = (result.results || []).map(row => JSON.parse(row.record_json));
    const columns = JSON.parse(source.columns_json);
    const profile = columns.map(column => {
      const values = rows.map(row => String(row[column] === undefined ? "" : row[column]).trim());
      const present = values.filter(Boolean);
      const numeric = present.map(value => Number(value)).filter(Number.isFinite);
      const unique = new Set(present);
      const item = {
        column, non_empty: present.length, missing: values.length - present.length,
        completeness_pct: values.length ? Math.round(present.length / values.length * 1000) / 10 : 0,
        unique_values: unique.size,
        inferred_type: !present.length ? "empty" : numeric.length / present.length >= 0.85 ? "numeric" :
          present.every(value => !Number.isNaN(Date.parse(value))) ? "date_or_time" : "text"
      };
      if (numeric.length) {
        item.numeric_min = Math.min(...numeric);
        item.numeric_max = Math.max(...numeric);
        item.numeric_mean = Math.round(numeric.reduce((sum, value) => sum + value, 0) / numeric.length * 100) / 100;
      }
      if (unique.size <= 8) item.common_values = [...unique].slice(0, 8);
      return item;
    });
    const summary = { dataset: source.name, row_count: rows.length, column_count: columns.length, profile };
    const interpretation = {
      engine: "NODUS Native Deterministic Intelligence",
      executive_summary: "Profiled " + rows.length + " row(s) and " + columns.length + " column(s). " + profile.filter(item => item.missing > 0).length + " column(s) contain missing values.",
      observations: profile.filter(item => item.inferred_type === "numeric").map(item => item.column + ": numeric range " + item.numeric_min + " to " + item.numeric_max + "."),
      data_quality_issues: profile.filter(item => item.missing > 0).map(item => item.column + ": " + item.missing + " missing value(s)."),
      recommended_questions: ["Confirm the source system and refresh date.", "Check whether missing values have a documented meaning.", "Validate inferred types before using this dataset for decisions."],
      next_steps: ["Resolve or document missing values.", "Reconcile critical totals with the source system."]
    };
    return json({ ok: true, ...summary, interpretation, mode: "native_deterministic_profile" });
  } catch { return json({ error: "Dataset analysis failed." }, 503); }
}
