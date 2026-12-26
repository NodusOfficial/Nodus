/**
 * Evidence-gap inventory for Vishn's bounded research runtime.
 *
 * The planner distinguishes executable research from missing infrastructure.
 * It never invents results or generates executable code. Only registered
 * experiments can run; blocked domains remain explicit research gaps.
 */
export const RESEARCH_AGENDA = Object.freeze([
  { id: "representation", experiment: "representation-scaling", priority: 70, executable: true,
    question: "Do indexed relation representations reduce work without changing query results?" },
  { id: "temporal-modeling", experiment: "temporal-context-prediction", priority: 75, executable: true,
    question: "Does context-conditioned prediction improve held-out performance on a known temporal process?" },
  { id: "causal-inference", experiment: "causal-intervention-recovery", priority: 95, executable: true,
    question: "Can randomized intervention recover a known causal effect under synthetic confounding?" },
  { id: "compositional-generalization", experiment: "compositional-program-induction", priority: 96, executable: true,
    question: "Can hidden primitive transformations be inferred from examples and composed on held-out programs?" },
  { id: "memory-retrieval", experiment: "provenance-temporal-memory-retrieval", priority: 90, executable: true,
    question: "Can persistent memory retrieve relevant evidence while preserving provenance and temporal validity?",
    blocker: null },
  { id: "distribution-shift", experiment: null, priority: 88, executable: false,
    question: "Do learned representations remain calibrated when the environment changes?",
    blocker: "No distribution-shift benchmark is implemented." },
  { id: "perception-grounding", experiment: null, priority: 85, executable: false,
    question: "Can observations be converted into grounded, uncertainty-aware state representations?",
    blocker: "No multimodal perception pipeline or benchmark is connected." },
  { id: "world-model", experiment: null, priority: 82, executable: false,
    question: "Can the system predict state transitions and detect model error in a changing environment?",
    blocker: "No external environment stream or predictive world-model benchmark is connected." },
  { id: "external-evidence", experiment: null, priority: 80, executable: false,
    question: "Can research claims be traced to retrieved, versioned primary sources?",
    blocker: "No independently verified source-provenance and claim-review benchmark is implemented." }
]);

/**
 * Build a gap report from persisted experiment rows. A result is evidence only
 * for its registered question; it is not generalized to neighbouring domains.
 */
export function buildResearchGapReport({ results = [], now = new Date() } = {}) {
  if (!Array.isArray(results)) throw new TypeError("results must be an array.");
  const generatedAt = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(generatedAt.getTime())) throw new TypeError("now must be a valid date.");
  const report = RESEARCH_AGENDA.map(item => {
    const rows = results.filter(row => row && row.experiment === item.experiment);
    const verified = rows.filter(row => row.verified === true);
    const latest = rows[0] || null;
    let status;
    if (!item.executable) status = "not_implemented";
    else if (!rows.length) status = "untested";
    else if (latest?.verified === true) status = "evidence_recorded";
    else status = "requires_investigation";
    return Object.freeze({
      id: item.id, question: item.question, priority: item.priority,
      executable: item.executable, status, runs: rows.length,
      verified_runs: verified.length,
      latest_observation_at: latest?.created_at || null,
      blocker: item.blocker || null,
      evidence_scope: item.executable
        ? "Only the registered benchmark and its stated test conditions."
        : "No runtime evidence; this remains an unimplemented research requirement."
    });
  });
  const gaps = report.filter(item => item.status !== "evidence_recorded");
  return Object.freeze({
    generated_at: generatedAt.toISOString(),
    agenda_version: "vishn-research-agenda-001",
    domains: report,
    open_gap_count: gaps.length,
    executable_gap_count: gaps.filter(item => item.executable).length,
    blocked_gap_count: gaps.filter(item => !item.executable).length,
    highest_priority_gap: [...gaps].sort((a,b) => b.priority-a.priority)[0]?.id || null,
    policy: "Only registered experiments execute. Missing infrastructure is reported, never simulated."
  });
}
