import { runModelAgent } from "../model-agent.js";
const ACTIVE_STAGES = new Set(["new", "qualified", "proposal", "negotiation"]);
const ACTIVE_TASKS = new Set(["open", "in_progress", "blocked"]);

export const portfolioAgent = {
  id: "portfolio-pattern-intelligence",
  version: "1.0.0",
  domain: "cross-record-patterns",
  categories: ["portfolio_concentration","ownership_gap","pipeline_visibility"],
  async execute(records, context) {
    const findings = [];
    const blockedTasks = (records.tasks || []).filter(x => x.status === "blocked");
    const activeProjects = (records.projects || []).filter(x => ["planned", "active", "blocked"].includes(x.status));
    const activeOpportunities = (records.opportunities || []).filter(x => ACTIVE_STAGES.has(x.stage));
    const unownedTasks = (records.tasks || []).filter(x => ACTIVE_TASKS.has(x.status) && !String(x.owner_name || "").trim());
    if (blockedTasks.length >= 2) {
      findings.push({
        fingerprint: "portfolio:blocked-work:workspace",
        category: "capacity_constraint",
        source_type: "workspace",
        source_id: "workspace",
        title: "Multiple work items are blocked",
        rationale: blockedTasks.length + " active tasks are marked blocked across a portfolio of " + activeProjects.length + " active projects. This may indicate a shared dependency or capacity constraint.",
        next_action: "Review the blocked tasks together, identify shared dependencies and assign an owner to remove the highest-impact blocker.",
        priority_score: Math.min(88, 58 + blockedTasks.length * 5),
        evidence: blockedTasks.slice(0, 10).map(x => ({ entity_type: "task", entity_id: x.id, field: "status", value: x.status }))
      });
    }
    if (unownedTasks.length >= 3) {
      findings.push({
        fingerprint: "portfolio:unowned-work:workspace",
        category: "ownership_gap",
        source_type: "workspace",
        source_id: "workspace",
        title: "Active work has no recorded owner",
        rationale: unownedTasks.length + " active tasks have no owner recorded. Unowned work is difficult to coordinate and verify.",
        next_action: "Assign accountable owners to the active tasks, starting with urgent and overdue work.",
        priority_score: Math.min(82, 52 + unownedTasks.length * 3),
        evidence: unownedTasks.slice(0, 10).map(x => ({ entity_type: "task", entity_id: x.id, field: "owner_name", value: x.owner_name || "" }))
      });
    }
    const missingValue = activeOpportunities.filter(x => x.value_amount === null || x.value_amount === undefined || x.value_amount === "");
    if (activeOpportunities.length >= 3 && missingValue.length >= 2) {
      findings.push({
        fingerprint: "portfolio:unquantified-pipeline:workspace",
        category: "pipeline_visibility",
        source_type: "workspace",
        source_id: "workspace",
        title: "Pipeline value is incomplete",
        rationale: missingValue.length + " of " + activeOpportunities.length + " active opportunities have no recorded value. Portfolio prioritisation may be distorted.",
        next_action: "Record estimated values and currencies for active opportunities, marking estimates clearly where exact values are unknown.",
        priority_score: 55,
        evidence: missingValue.slice(0, 10).map(x => ({ entity_type: "opportunity", entity_id: x.id, field: "value_amount", value: x.value_amount ?? "" }))
      });
    }
    const model = await runModelAgent(context.ai, this, records);
    return { findings:[...findings,...model.findings], metrics:{cross_record_patterns_examined:3,blocked_tasks:blockedTasks.length,unowned_tasks:unownedTasks.length,active_opportunities:activeOpportunities.length,reasoning_mode:model.mode,model_findings:model.findings.length} };
  }
};
