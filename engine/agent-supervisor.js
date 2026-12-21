import { runVishnOperatingCycle } from "./specialist-agents.js";

/**
 * Compatibility entry point for older callers.
 * Specialist selection and execution are owned by deterministic Vishn code.
 * External model adapters are intentionally ignored.
 */
export async function runSupervisedAgentTeam({
  objective,
  workspaceId,
  leads = [],
  activities = [],
  outcomes = [],
  businessProfile = null,
  deterministicReview,
  now = new Date()
} = {}) {
  const plan = await runVishnOperatingCycle({
    objective,
    workspaceId,
    leads,
    activities,
    outcomes,
    businessProfile,
    deterministicReview,
    now
  });
  return {
    ...plan,
    engine_mode: "model_free_deterministic",
    model: "not_used",
    model_calls: 0,
    supervisor: {
      ...(plan.supervisor || {}),
      status: "completed",
      checks: [
        ...(plan.supervisor?.checks || []),
        "No external language model was invoked.",
        "Specialist selection and work products were produced by Vishn-owned deterministic rules.",
        "Every retained finding remains tied to supplied workspace evidence."
      ]
    }
  };
}
