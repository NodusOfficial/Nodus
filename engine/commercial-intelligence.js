import { isCustomerActivityType } from "./activity-evidence.js";

// Vishn AI Commercial Intelligence — deterministic portfolio diagnosis.
// Scores operational exposure from tenant-provided evidence. It does not predict revenue,
// infer conversion probability, or treat missing data as a negative customer signal.
const ACTIVE = new Set(["new","qualified","contacted","pilot","proposal","negotiation"]);
const CLOSED = new Set(["won","lost","closed_won","closed_lost"]);
const DAY = 86_400_000;
const round = n => Number(n.toFixed(2));
const validDate = value => { const n = Date.parse(value || ""); return Number.isFinite(n) ? n : null; };
const validMoney = lead => {
  const amount = Number(lead?.deal_value);
  const currency = String(lead?.currency || "").trim().toUpperCase();
  return Number.isFinite(amount) && amount > 0 && /^[A-Z]{3}$/.test(currency)
    ? { amount, currency } : null;
};

/**
 * Produce a reproducible diagnosis of commercial execution friction.
 * All findings cite input record IDs and observed fields. Currency totals remain separated.
 */
export function analyzeCommercialSystem({ workspaceId, leads = [], activities = [], now = new Date(), staleAfterDays = 7 } = {}) {
  if (typeof workspaceId !== "string" || !workspaceId.trim()) throw new Error("workspaceId is required");
  if (!Array.isArray(leads) || !Array.isArray(activities)) throw new Error("leads and activities must be arrays");
  const at = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(at.getTime())) throw new Error("A valid analysis timestamp is required");
  const staleDays = Number.isInteger(Number(staleAfterDays)) && Number(staleAfterDays) >= 1 && Number(staleAfterDays) <= 90 ? Number(staleAfterDays) : 7;

  const activityByLead = new Map();
  for (const activity of activities) {
    const id = String(activity?.lead_id || "");
    const kind = String(activity?.activity_type || "").toLowerCase();
    const time = validDate(activity?.created_at);
    if (!id || !time || !isCustomerActivityType(kind)) continue;
    const rows = activityByLead.get(id) || [];
    rows.push({ id: activity.id || null, activity_type: kind || "unspecified", created_at: new Date(time).toISOString() });
    activityByLead.set(id, rows);
  }

  const seen = new Set();
  const records = [];
  const duplicateIds = [];
  for (const lead of leads) {
    const id = String(lead?.id || "").trim();
    if (!id) continue;
    if (seen.has(id)) { duplicateIds.push(id); continue; }
    seen.add(id);
    const stage = String(lead.stage || lead.status || "new").toLowerCase();
    if (!ACTIVE.has(stage) && !CLOSED.has(stage)) continue;
    const events = activityByLead.get(id) || [];
    const contactTimes = [validDate(lead.last_contacted_at), ...events.map(e => validDate(e.created_at))].filter(Number.isFinite);
    const created = validDate(lead.created_at);
    const lastTouch = contactTimes.length ? Math.max(...contactTimes) : created;
    const ageDays = lastTouch === null ? null : Math.max(0, Math.floor((at.getTime() - lastTouch) / DAY));
    const dueAt = validDate(lead.next_follow_up_at);
    const overdueDays = dueAt === null ? null : Math.floor((at.getTime() - dueAt) / DAY);
    const active = ACTIVE.has(stage);
    const missingNextStep = active && !String(lead.next_action || "").trim() && !String(lead.next_follow_up_at || "").trim();
    const overdue = active && overdueDays !== null && overdueDays >= 0;
    const stale = active && ageDays !== null && ageDays >= staleDays;
    const money = validMoney(lead);
    const issues = [];
    if (overdue) issues.push({ code: "follow_up_overdue", field: "next_follow_up_at", observed: lead.next_follow_up_at, days: overdueDays });
    if (stale) issues.push({ code: "no_recent_customer_activity", field: "last_customer_touch", observed: lastTouch === null ? null : new Date(lastTouch).toISOString(), days: ageDays });
    if (missingNextStep) issues.push({ code: "next_step_missing", field: "next_action", observed: null });
    if (active && !String(lead.need || "").trim()) issues.push({ code: "qualification_context_missing", field: "need", observed: null });
    if (active && lead.deal_value != null && !money) issues.push({ code: "deal_value_unusable", field: "deal_value/currency", observed: { deal_value: lead.deal_value, currency: lead.currency || null } });

    const components = {
      overdue_follow_up: overdue ? Math.min(35, 25 + overdueDays) : 0,
      inactivity: stale ? Math.min(25, 10 + Math.max(0, ageDays - staleDays)) : 0,
      stage_exposure: ({ negotiation: 18, proposal: 15, pilot: 12, qualified: 9, contacted: 6, new: 4 })[stage] || 0,
      missing_next_step: missingNextStep ? 12 : 0,
      missing_qualification_context: active && !String(lead.need || "").trim() ? 5 : 0
    };
    const exposureScore = active ? Math.min(100, Object.values(components).reduce((a,b)=>a+b,0)) : 0;
    records.push({
      lead_id: id, stage, active, company: String(lead.company || lead.name || id),
      exposure_score: exposureScore, exposure_band: exposureScore >= 65 ? "critical" : exposureScore >= 40 ? "high" : exposureScore >= 20 ? "moderate" : "low",
      deal_value: money?.amount ?? null, currency: money?.currency ?? null,
      age_since_customer_touch_days: ageDays, overdue_days: overdue ? overdueDays : null,
      components, findings: issues,
      evidence_refs: [
        ...(overdue ? ["next_follow_up_at"] : []),
        ...(stale ? ["last_contacted_at", "customer_sales_activities"] : []),
        ...(missingNextStep ? ["next_action", "next_follow_up_at"] : []),
        ...(!String(lead.need || "").trim() && active ? ["need"] : [])
      ]
    });
  }

  const activeRows = records.filter(r => r.active);
  const flagged = activeRows.filter(r => r.findings.length);
  const valueByCurrency = {};
  const exposedByCurrency = {};
  const stageCounts = {};
  for (const row of records) {
    stageCounts[row.stage] = (stageCounts[row.stage] || 0) + 1;
    if (!row.active || row.deal_value === null) continue;
    valueByCurrency[row.currency] = round((valueByCurrency[row.currency] || 0) + row.deal_value);
    if (row.findings.length) exposedByCurrency[row.currency] = round((exposedByCurrency[row.currency] || 0) + row.deal_value);
  }

  const diagnostics = [];
  const rate = (n,d) => d ? round(n / d * 100) : null;
  const wonRows = records.filter(r => r.stage === "won" || r.stage === "closed_won");
  const lostRows = records.filter(r => r.stage === "lost" || r.stage === "closed_lost");
  const wonValueByCurrency = {};
  const lostValueByCurrency = {};
  for (const row of wonRows) if (row.deal_value !== null) wonValueByCurrency[row.currency] = round((wonValueByCurrency[row.currency] || 0) + row.deal_value);
  for (const row of lostRows) if (row.deal_value !== null) lostValueByCurrency[row.currency] = round((lostValueByCurrency[row.currency] || 0) + row.deal_value);
  if (activeRows.length >= 3 && rate(activeRows.filter(r=>r.findings.some(f=>f.code==="follow_up_overdue")).length, activeRows.length) >= 20) {
    diagnostics.push({ code: "follow_up_control_gap", severity: "high", finding: "At least one fifth of active opportunities have overdue follow-ups.", evidence_count: activeRows.filter(r=>r.findings.some(f=>f.code==="follow_up_overdue")).length, recommended_response: "Review follow-up ownership, due-date discipline and suppression rules before increasing outreach volume." });
  }
  if (activeRows.length >= 3 && rate(activeRows.filter(r=>r.findings.some(f=>f.code==="no_recent_customer_activity")).length, activeRows.length) >= 30) {
    diagnostics.push({ code: "activity_capture_gap", severity: "high", finding: "At least three tenths of active opportunities have no recent customer interaction recorded. This may be a record-keeping gap; it does not establish buyer disinterest.", evidence_count: activeRows.filter(r=>r.findings.some(f=>f.code==="no_recent_customer_activity")).length, recommended_response: "Confirm whether interactions occurred outside the recorded system, then validate opportunity status before deciding on outreach." });
  }
  if (activeRows.length >= 3 && rate(activeRows.filter(r=>r.findings.some(f=>f.code==="next_step_missing")).length, activeRows.length) >= 20) {
    diagnostics.push({ code: "execution_ownership_gap", severity: "medium", finding: "At least one fifth of active opportunities lack a recorded next action and follow-up date.", evidence_count: activeRows.filter(r=>r.findings.some(f=>f.code==="next_step_missing")).length, recommended_response: "Require a named next action or explicit follow-up date before an opportunity leaves review." });
  }
  const sorted = [...activeRows].sort((a,b)=>b.exposure_score-a.exposure_score || a.lead_id.localeCompare(b.lead_id));
  const qualityIssues = records.reduce((n,r)=>n+r.findings.length,0) + duplicateIds.length;
  return {
    workspace_id: workspaceId, generated_at: at.toISOString(),
    methodology: "deterministic_evidence_weighted_operational_exposure_v1",
    summary: {
      records_received: leads.length, records_reviewed: records.length, active_opportunities: activeRows.length,
      flagged_opportunities: flagged.length, flagged_rate_pct: rate(flagged.length, activeRows.length),
      overdue_follow_ups: activeRows.filter(r=>r.overdue_days !== null).length,
      stale_opportunities: activeRows.filter(r=>r.findings.some(f=>f.code==="no_recent_customer_activity")).length,
      missing_next_steps: activeRows.filter(r=>r.findings.some(f=>f.code==="next_step_missing")).length,
      stage_counts: stageCounts, open_pipeline_value_by_currency: valueByCurrency,
      flagged_open_value_by_currency: exposedByCurrency,
      closed_won_opportunities: wonRows.length, closed_lost_opportunities: lostRows.length,
      closed_outcomes_count: wonRows.length + lostRows.length,
      closed_won_share_pct: rate(wonRows.length, wonRows.length + lostRows.length),
      recorded_won_value_by_currency: wonValueByCurrency,
      recorded_lost_value_by_currency: lostValueByCurrency,
      evidence_quality: qualityIssues ? "review_required" : "no_detected_defects"
    },
    diagnostics,
    priority_opportunities: sorted.slice(0,25),
    data_quality: { duplicate_lead_ids: [...new Set(duplicateIds)], records_with_findings: flagged.length, finding_count: qualityIssues },
    interpretation_limits: [
      "Exposure scores rank observable operational friction; they are not close probabilities.",
      "Flagged pipeline value is the recorded value of flagged opportunities, not forecast revenue or guaranteed recoverable revenue.",
      "Current stage counts are a snapshot, not stage-conversion rates.",
      "Closed-won share is a current-stage snapshot, not a cohort conversion rate; recorded won value is not attributed or guaranteed revenue.",
      "Missing evidence remains unknown and is never imputed."
    ]
  };
}
