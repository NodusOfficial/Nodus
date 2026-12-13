import { analyseOperations } from "../intelligence.js";

export const opportunityAgent = {
  id: "opportunity-intelligence",
  version: "1.0.0",
  domain: "commercial-opportunities",
  async execute(records, context) {
    const findings = analyseOperations(records, context.now).filter(x =>
      x.category === "stalled_opportunity" || x.category === "missing_next_step"
    );
    return { findings, metrics: { opportunities_examined: (records.opportunities || []).length } };
  }
};
