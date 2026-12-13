// NODUS Factory: five internal specialist agents supervised by Central Intelligence.
// The specialists never form a customer-facing chat surface. Central Intelligence is the
// sole customer-facing operator and owns need discovery, prioritisation and delivery gates.
import { buildBusinessTwin } from "./business-twin.js";
import { analyzeCommercialSystem } from "./commercial-intelligence.js";
import { analyzeSalesPipeline } from "./sales-agent.js";
import { verifySalesProposals } from "./recommendation-verifier.js";

export const FACTORY_AGENTS = Object.freeze([
  { id: "memory", name: "Memory Agent", responsibility: "Business context, records, provenance and data quality" },
  { id: "opportunity", name: "Opportunity Agent", responsibility: "Commercial opportunities and prioritisation" },
  { id: "risk", name: "Risk Agent", responsibility: "Operational, data and revenue-execution risks" },
  { id: "recommendation", name: "Recommendation Agent", responsibility: "Evidence-linked plans and proposed work" },
  { id: "verification", name: "Verification Agent", responsibility: "Independent challenge, discrepancy detection and release checks" }
]);

const text = (value, max = 2000) => String(value ?? "").trim().slice(0, max);
const count = value => Array.isArray(value) ? value.length : 0;

export function classifyCustomerFeedback(input = {}) {
  const raw = text(input.type || input.category, 40).toLowerCase();
  const aliases = {
    correction: "factual_correction", fact: "factual_correction",
    preference: "strategy_preference", strategy: "strategy_preference",
    policy: "operating_policy", authority: "operating_policy",
    quality: "deliverable_quality", task: "deliverable_quality",
    outcome: "business_outcome", result: "business_outcome"
  };
  const allowed = new Set(["factual_correction", "strategy_preference", "operating_policy", "deliverable_quality", "business_outcome"]);
  const category = aliases[raw] || raw;
  if (!allowed.has(category)) return { accepted: false, reason: "Unsupported feedback category." };
  const message = text(input.message || input.content, 4000);
  if (!message) return { accepted: false, reason: "Feedback content is required." };
  return {
    accepted: true,
    category,
    message,
    corrected_value: text(input.corrected_value, 1000) || null,
    source_ref: text(input.source_ref, 500) || null,
    scope: text(input.scope, 120) || "workspace",
    effective_at: text(input.effective_at, 40) || null,
    requires_review: category === "factual_correction" || category === "operating_policy"
  };
}

function deriveBusinessNeeds({ twin, commercial, profile = {}, feedback = [] }) {
  const needs = [];
  const metrics = twin.metrics || {};
  const quality = twin.evidence_quality || {};
  const profileFields = ["industry", "revenue_model", "products_services", "target_customers", "sales_process"];
  const missingProfile = profileFields.filter(key => !text(profile[key], 1000));
  if (!count(twin.graph?.nodes) || !metrics.leads_received) {
    needs.push({
      id: "establish_business_baseline", priority: "critical",
      title: "Establish a reliable business baseline",
      reason: "NODUS does not yet have enough opportunity and activity records to diagnose the operating system.",
      evidence_refs: ["customer_sales_leads", "customer_sales_activities"],
      confidence: "high", action: "Import or enter the business's current pipeline and record history."
    });
  }
  if (missingProfile.length) {
    needs.push({
      id: "complete_business_context", priority: "high",
      title: "Complete the business context",
      reason: "The operating profile is incomplete; strategic interpretation must remain limited until these fields are known.",
      evidence_refs: missingProfile.map(key => "business_profile." + key),
      missing_fields: missingProfile, confidence: "high",
      action: "Complete the missing business profile fields."
    });
  }
  if (quality.status !== "clean") {
    needs.push({
      id: "repair_business_evidence", priority: "high",
      title: "Resolve business-data discrepancies",
      reason: "The current business snapshot contains anomalies or incomplete evidence.",
      evidence_refs: (twin.anomalies || []).slice(0, 12).map(item => item.code),
      confidence: "high", action: "Review the flagged records before relying on affected conclusions."
    });
  }
  for (const diagnostic of commercial.diagnostics || []) {
    needs.push({
      id: "address_" + diagnostic.code, priority: diagnostic.severity === "high" ? "high" : "normal",
      title: diagnostic.finding, reason: diagnostic.recommended_response,
      evidence_refs: ["commercial_intelligence.diagnostics." + diagnostic.code],
      confidence: "medium", action: diagnostic.recommended_response
    });
  }
  if (metrics.overdue_follow_ups > 0 || metrics.stale_opportunities > 0 || metrics.missing_next_steps > 0) {
    needs.push({
      id: "recover_pipeline_follow_through", priority: "high",
      title: "Recover stalled commercial follow-through",
      reason: "Recorded pipeline activity shows overdue follow-ups, stale opportunities or missing next steps.",
      evidence_refs: ["business_twin.metrics.overdue_follow_ups", "business_twin.metrics.stale_opportunities", "business_twin.metrics.missing_next_steps"],
      confidence: "high", action: "Review the highest-priority opportunities and assign evidence-backed next steps."
    });
  }
  if (feedback.length) {
    needs.push({
      id: "incorporate_customer_feedback", priority: "normal",
      title: "Incorporate customer feedback",
      reason: "New feedback is available for Central Intelligence to reconcile with business context and operating policy.",
      evidence_refs: feedback.map((_, index) => "feedback." + index),
      confidence: "high", action: "Reassess affected objectives and recommendations."
    });
  }
  const rank = { critical: 0, high: 1, normal: 2, low: 3 };
  return needs.sort((a, b) => rank[a.priority] - rank[b.priority] || a.id.localeCompare(b.id));
}

function buildDeliveryGate({ twin, recommendations, verification, now }) {
  const qualityStatus = twin.evidence_quality?.status || "unknown";
  const verified = verification.verified || [];
  const rejected = verification.rejected || [];
  const criticalAnomalies = (twin.anomalies || []).filter(item => item.severity === "high");
  const blocked = criticalAnomalies.length > 0;
  const gifts = verified.map(item => ({
    id: item.id,
    title: item.title,
    status: "verified_for_review",
    evidence: item.verification.evidence,
    confidence_score: item.verification.confidence_score,
    requires_customer_approval: true,
    content: item.description
  }));
  const withheld = rejected.map(item => ({
    id: item.id, title: item.title, status: "withheld",
    reason: item.verification.challenge_result || "Independent verification failed."
  }));
  return {
    status: blocked ? "blocked" : rejected.length || qualityStatus !== "clean" ? "review_required" : "verified",
    generated_at: now.toISOString(),
    release_policy: "No recommendation is presented as a verified deliverable unless its source evidence and current business state pass independent checks. External actions remain approval-gated.",
    verified_gifts: blocked ? [] : gifts,
    withheld_gifts: [...withheld, ...(blocked ? [{ status: "withheld", reason: "Critical business-data anomalies require correction before release." }] : [])],
    checks: {
      business_snapshot: qualityStatus,
      proposals_received: count(recommendations),
      independently_verified: count(verified),
      rejected_or_withheld: count(rejected),
      critical_anomalies: criticalAnomalies.length
    }
  };
}

export function runNodusFactory({ workspaceId, leads = [], activities = [], profile = {}, feedback = [], now = new Date(), staleAfterDays = 7 } = {}) {
  if (!text(workspaceId, 160)) throw new Error("workspaceId is required.");
  if (!Array.isArray(leads) || !Array.isArray(activities) || !Array.isArray(feedback)) throw new Error("Factory inputs must be arrays.");
  const at = now instanceof Date ? new Date(now) : new Date(now);
  if (!Number.isFinite(at.getTime())) throw new Error("A valid factory timestamp is required.");

  // Five bounded specialist workloads. Their outputs are private factory records.
  const memory = buildBusinessTwin({ workspaceId, leads, activities, now: at, staleAfterDays });
  const opportunity = analyzeCommercialSystem({ workspaceId, leads, activities, now: at, staleAfterDays });
  const risk = {
    diagnostics: opportunity.diagnostics || [],
    anomalies: memory.anomalies || [],
    metrics: {
      overdue_follow_ups: memory.metrics.overdue_follow_ups,
      stale_opportunities: memory.metrics.stale_opportunities,
      missing_next_steps: memory.metrics.missing_next_steps
    }
  };
  const recommendation = analyzeSalesPipeline({
    tenantId: workspaceId, leads, activities, now: at,
    policy: { stale_after_days: staleAfterDays }
  });
  const verification = verifySalesProposals({
    proposals: recommendation.proposals, leads, activities, now: at, staleAfterDays
  });

  const acceptedFeedback = feedback.map(classifyCustomerFeedback).filter(item => item.accepted);
  const needs = deriveBusinessNeeds({ twin: memory, commercial: opportunity, profile, feedback: acceptedFeedback });
  const delivery = buildDeliveryGate({
    twin: memory, recommendations: recommendation.proposals, verification, now: at
  });
  const factoryTrace = FACTORY_AGENTS.map(agent => ({
    agent_id: agent.id,
    responsibility: agent.responsibility,
    status: "completed",
    output_count: ({
      memory: count(memory.graph?.nodes),
      opportunity: count(opportunity.priority_opportunities),
      risk: count(risk.diagnostics) + count(risk.anomalies),
      recommendation: count(recommendation.proposals),
      verification: count(verification.verified) + count(verification.rejected)
    })[agent.id]
  }));

  return {
    central_intelligence: {
      role: "customer_facing_operator",
      status: delivery.status === "blocked" ? "needs_intervention" : "ready",
      executive_summary: needs[0]?.reason || "The current business snapshot has no detected priority requiring immediate intervention.",
      identified_needs: needs,
      next_best_action: needs[0]?.action || "Continue monitoring the business and refresh the operating review.",
      customer_feedback: acceptedFeedback,
      delivery
    },
    business_twin: memory,
    commercial_intelligence: opportunity,
    risk_register: risk,
    recommendations: recommendation,
    verification,
    factory: {
      supervisor: "central_intelligence",
      agents: factoryTrace,
      all_five_agents_reported: factoryTrace.length === 5 && factoryTrace.every(item => item.status === "completed"),
      customer_chat_surfaces_for_specialists: false
    }
  };
}
