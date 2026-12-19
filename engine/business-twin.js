import { isCustomerActivityType } from "./activity-evidence.js";

// Vishn AI Business Digital Twin — deterministic, tenant-scoped operational snapshot.
// This module does not infer missing facts. It preserves provenance, flags data defects,
// and computes currency-safe operational measures from the supplied workspace records.

const STAGES = new Set(["new","qualified","contacted","pilot","proposal","negotiation","won","lost"]);
const CLOSED = new Set(["won","lost"]);
const DAY = 86_400_000;

function timestamp(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function currencyCode(value) {
  const code = String(value || "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
}
function add(map, key, amount) {
  map[key] = Number(((map[key] || 0) + amount).toFixed(2));
}

/**
 * Build a read-only business-state snapshot for one authenticated workspace.
 * Inputs must already have been loaded with workspace-scoped SQL predicates.
 * @returns {object} snapshot, graph, metrics, evidence_quality and anomalies.
 */
export function buildBusinessTwin({ workspaceId, leads = [], activities = [], businessProfile = null, now = new Date(), staleAfterDays = 7 } = {}) {
  if (typeof workspaceId !== "string" || !workspaceId.trim()) throw new Error("workspaceId is required");
  if (!Array.isArray(leads) || !Array.isArray(activities)) throw new Error("leads and activities must be arrays");
  const at = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(at.getTime())) throw new Error("A valid snapshot timestamp is required");

  const staleDays = Number.isInteger(Number(staleAfterDays)) ? Math.max(1, Math.min(90, Number(staleAfterDays))) : 7;
  const anomalies = [];
  const profile = businessProfile && typeof businessProfile === "object" && !Array.isArray(businessProfile) ? businessProfile : {};
  const profileFields = ["company","website","industry","revenue_model","products_services","target_customers","lead_sources","sales_process","average_deal_value","monthly_lead_volume","monthly_revenue_range","pain_points"];
  const businessContext = {
    source: Object.keys(profile).length ? "customer_entered_business_profile" : "not_provided",
    profile_status: String(profile.profile_status || "incomplete"),
    company: String(profile.company || "").slice(0, 140),
    website: String(profile.website || "").slice(0, 240),
    industry: String(profile.industry || "").slice(0, 120),
    revenue_model: String(profile.revenue_model || "").slice(0, 120),
    products_services: String(profile.products_services || "").slice(0, 2000),
    target_customers: String(profile.target_customers || "").slice(0, 1500),
    lead_sources: String(profile.lead_sources || "").slice(0, 1500),
    sales_process: String(profile.sales_process || "").slice(0, 2500),
    average_deal_value: String(profile.average_deal_value || "").slice(0, 120),
    monthly_lead_volume: String(profile.monthly_lead_volume || "").slice(0, 80),
    monthly_revenue_range: String(profile.monthly_revenue_range || "").slice(0, 120),
    pain_points: String(profile.pain_points || "").slice(0, 2000),
    populated_fields: profileFields.filter(key => String(profile[key] || "").trim()).length
  };
  const hasBusinessContext = businessContext.populated_fields > 0;
  const seenLeadIds = new Set();
  const leadById = new Map();
  const activityByLead = new Map();
  const nodes = [];
  const edges = [];
  if (hasBusinessContext) {
    const businessNodeId = "business:" + workspaceId;
    nodes.push({
      id: businessNodeId, type: "business",
      label: businessContext.company || "Customer business",
      industry: businessContext.industry || null,
      revenue_model: businessContext.revenue_model || null,
      profile_status: businessContext.profile_status
    });
  }
  const pipelineByCurrency = {};
  const wonByCurrency = {};
  const stageCounts = {};
  const companies = new Map();
  let active = 0, overdue = 0, stale = 0, missingNextStep = 0, invalidMoney = 0;

  // Index customer-originated interactions before scoring. Internal administrative
  // events remain in the audit graph but must not reset customer-touch recency.
  for (const activity of activities) {
    const leadId = String(activity?.lead_id || "").trim();
    if (!leadId || !isCustomerActivityType(activity?.activity_type)) continue;
    const list = activityByLead.get(leadId) || [];
    list.push(activity);
    activityByLead.set(leadId, list);
  }

  for (const lead of leads) {
    const id = String(lead?.id || "").trim();
    if (!id) { anomalies.push({ code: "lead_missing_id", severity: "high" }); continue; }
    if (seenLeadIds.has(id)) { anomalies.push({ code: "duplicate_lead_id", severity: "high", lead_id: id }); continue; }
    seenLeadIds.add(id);
    leadById.set(id, lead);

    const rawStage = String(lead.stage || lead.status || "new").trim().toLowerCase();
    const stage = STAGES.has(rawStage) ? rawStage : "unknown";
    if (stage === "unknown") anomalies.push({ code: "unknown_stage", severity: "medium", lead_id: id, observed: rawStage.slice(0, 60) });
    stageCounts[stage] = (stageCounts[stage] || 0) + 1;
    if (!CLOSED.has(stage) && stage !== "unknown") active++;

    const amount = lead.deal_value === null || lead.deal_value === "" ? null : Number(lead.deal_value);
    const currency = currencyCode(lead.currency);
    const validAmount = amount !== null && Number.isFinite(amount) && amount >= 0 && currency;
    if (amount !== null && !validAmount) {
      invalidMoney++;
      anomalies.push({ code: "invalid_deal_value", severity: "medium", lead_id: id });
    }
    if (validAmount && stage !== "lost" && stage !== "unknown") add(stage === "won" ? wonByCurrency : pipelineByCurrency, currency, amount);

    const followUp = timestamp(lead.next_follow_up_at);
    const created = timestamp(lead.created_at);
    const contacted = timestamp(lead.last_contacted_at);
    if (lead.next_follow_up_at && followUp === null) anomalies.push({ code: "invalid_follow_up_timestamp", severity: "medium", lead_id: id });
    if (lead.created_at && created === null) anomalies.push({ code: "invalid_created_timestamp", severity: "low", lead_id: id });
    if (followUp !== null && followUp <= at.getTime() && !CLOSED.has(stage)) overdue++;
    const activityTimes = (activityByLead.get(id) || []).map(item => timestamp(item.created_at)).filter(value => value !== null);
    const latestActivity = activityTimes.length ? Math.max(...activityTimes) : null;
    const lastTouch = [contacted, latestActivity, created].filter(value => value !== null).reduce((max, value) => Math.max(max, value), -Infinity);
    if (Number.isFinite(lastTouch) && at.getTime() - lastTouch >= staleDays * DAY && !CLOSED.has(stage)) stale++;
    if (!String(lead.next_action || "").trim() && !lead.next_follow_up_at && !CLOSED.has(stage)) missingNextStep++;

    const companyName = String(lead.company || "").trim();
    const companyKey = companyName.toLocaleLowerCase();
    if (companyName) {
      if (!companies.has(companyKey)) {
        const companyId = "company:" + companyKey.replace(/[^a-z0-9]+/g, "-").slice(0, 80);
        companies.set(companyKey, companyId);
        nodes.push({ id: companyId, type: "company", label: companyName });
      }
      edges.push({ from: companies.get(companyKey), to: "lead:" + id, type: "has_opportunity" });
    }
    nodes.push({
      id: "lead:" + id, type: "opportunity", stage,
      deal_value: validAmount ? amount : null, currency: validAmount ? currency : null,
      source: String(lead.source || "unknown").slice(0, 80)
    });
    if (hasBusinessContext) edges.push({ from: "business:" + workspaceId, to: "lead:" + id, type: "tracks_opportunity" });
  }

  for (const activity of activities) {
    const leadId = String(activity?.lead_id || "").trim();
    if (!leadId || !leadById.has(leadId)) {
      anomalies.push({ code: "orphan_activity", severity: "medium", activity_id: String(activity?.id || "").slice(0, 100) || null });
      continue;
    }
    const activityId = String(activity.id || "");
    if (activityId) {
      nodes.push({ id: "activity:" + activityId, type: "activity", activity_type: String(activity.activity_type || "unknown").slice(0, 80) });
      edges.push({ from: "lead:" + leadId, to: "activity:" + activityId, type: "has_activity" });
    }
    if (activity.created_at && timestamp(activity.created_at) === null) {
      anomalies.push({ code: "invalid_activity_timestamp", severity: "low", activity_id: activityId || null });
    }
  }

  const total = leads.length;
  const anomalyPenalty = Math.min(0.5, anomalies.length / Math.max(1, total + activities.length) * 0.5);
  const completeness = total === 0 ? 0 : Math.max(0, Math.min(1,
    1 - (invalidMoney + anomalies.filter(a => a.code === "unknown_stage" || a.code === "invalid_created_timestamp").length) / total
  ));
  return {
    workspace_id: workspaceId,
    business_context: businessContext,
    generated_at: at.toISOString(),
    version: 1,
    entities: { companies: companies.size, opportunities: seenLeadIds.size, activities: activities.length - anomalies.filter(a => a.code === "orphan_activity").length },
    metrics: {
      leads_received: total,
      active_opportunities: active,
      overdue_follow_ups: overdue,
      stale_opportunities: stale,
      stale_after_days: staleDays,
      missing_next_steps: missingNextStep,
      stage_counts: stageCounts,
      open_pipeline_value_by_currency: pipelineByCurrency,
      won_value_by_currency: wonByCurrency
    },
    graph: { nodes, edges },
    evidence_quality: {
      completeness: Number(completeness.toFixed(3)),
      confidence: Number(Math.max(0, completeness - anomalyPenalty).toFixed(3)),
      anomaly_count: anomalies.length,
      status: anomalies.length === 0 ? "clean" : "review_required"
    },
    anomalies
  };
}
