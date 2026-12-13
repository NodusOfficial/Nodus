import { analyseOperations } from "../intelligence.js";

export const deliveryRiskAgent = {
  id: "delivery-risk-intelligence",
  version: "1.0.0",
  domain: "delivery-and-workload-risk",
  async execute(records, context) {
    const findings = analyseOperations(records, context.now).filter(x =>
      ["overdue_work", "project_risk", "project_drift"].includes(x.category)
    );
    return {
      findings,
      metrics: {
        projects_examined: (records.projects || []).length,
        tasks_examined: (records.tasks || []).length
      }
    };
  }
};
