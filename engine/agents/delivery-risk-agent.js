import { analyseOperations } from "../intelligence.js";
import { runModelAgent } from "../model-agent.js";

const definition = { id:"delivery-risk-intelligence", domain:"delivery-and-workload-risk", categories:["delivery_risk","workload_conflict","milestone_dependency"] };
export const deliveryRiskAgent = {
  ...definition, version:"1.0.0",
  async execute(records, context) {
    const deterministic = analyseOperations(records, context.now).filter(x => ["overdue_work","project_risk","project_drift"].includes(x.category));
    const model = await runModelAgent(context.ai, definition, records);
    return { findings:[...deterministic,...model.findings], metrics:{projects_examined:(records.projects||[]).length,tasks_examined:(records.tasks||[]).length,reasoning_mode:model.mode,model_findings:model.findings.length} };
  }
};
