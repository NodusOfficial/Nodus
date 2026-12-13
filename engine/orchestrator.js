import { opportunityAgent } from "./agents/opportunity-agent.js";
import { relationshipAgent } from "./agents/relationship-agent.js";
import { opportunityNextStepAgent } from "./agents/opportunity-next-step-agent.js";
import { taskDeadlineAgent } from "./agents/task-deadline-agent.js";
import { taskOwnershipAgent } from "./agents/task-ownership-agent.js";
import { pipelineQualityAgent } from "./agents/pipeline-quality-agent.js";
import { deliveryRiskAgent } from "./agents/delivery-risk-agent.js";
import { portfolioAgent } from "./agents/portfolio-agent.js";
import { verificationAgent } from "./agents/verification-agent.js";

const AGENTS = [opportunityAgent, opportunityNextStepAgent, relationshipAgent, deliveryRiskAgent, taskDeadlineAgent, taskOwnershipAgent, pipelineQualityAgent, portfolioAgent];

export async function orchestrateBusinessIntelligence(records = {}, now = new Date().toISOString(), ai = null) {
  const startedAt = new Date().toISOString();
  const context = { now, ai, workspaceContext: records.memory || null };
  const executions = await Promise.all(AGENTS.map(async agent => {
    const started = Date.now();
    try {
      const result = await agent.execute(records, context);
      return {
        agent_id: agent.id,
        version: agent.version,
        domain: agent.domain,
        status: "completed",
        duration_ms: Date.now() - started,
        findings: result.findings || [],
        metrics: result.metrics || {}
      };
    } catch (error) {
      return {
        agent_id: agent.id,
        version: agent.version,
        domain: agent.domain,
        status: "failed",
        duration_ms: Date.now() - started,
        findings: [],
        metrics: {},
        error: String(error?.message || "Agent execution failed").slice(0, 240)
      };
    }
  }));

  const allFindings = executions.flatMap(x => x.findings);
  const unique = new Map();
  for (const finding of allFindings) {
    const previous = unique.get(finding.fingerprint);
    if (!previous || finding.priority_score > previous.priority_score) unique.set(finding.fingerprint, finding);
  }
  const verification = await verificationAgent.execute([...unique.values()], records);
  const verified = verification.verified
    .map(x => ({ ...x.finding, verification: x.verification }))
    .sort((a, b) => b.priority_score - a.priority_score || a.title.localeCompare(b.title));

  return {
    orchestration_id: crypto.randomUUID(),
    started_at: startedAt,
    completed_at: new Date().toISOString(),
    status: executions.some(x => x.status === "failed") ? "partial" : "completed",
    agents_total: AGENTS.length + 1,
    agents_completed: executions.filter(x => x.status === "completed").length + 1,
    agents_failed: executions.filter(x => x.status === "failed").length,
    candidates_generated: allFindings.length,
    duplicates_resolved: allFindings.length - unique.size,
    findings_verified: verification.verified.length,
    findings_rejected: verification.rejected.length,
    executions: executions.map(({ findings, ...meta }) => ({ ...meta, findings_generated: findings.length })),
    findings: verified
  };
}
