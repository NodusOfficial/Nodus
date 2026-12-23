/**
 * Session inspection projection.
 * Answers the ten required inspection questions from a persisted training
 * session record without exposing secrets or fabricating missing stages.
 */

export const SESSION_INSPECTION_QUESTIONS = Object.freeze([
  { id: "teacher_identity", question: "Which teacher taught this session?" },
  { id: "lesson_objective", question: "What was taught, and why?" },
  { id: "teacher_contribution", question: "What exactly came from the teacher versus Vishn itself?" },
  { id: "vishn_independent_work", question: "What did Vishn derive or verify independently?" },
  { id: "verification_method", question: "How were the lesson's claims and exercises tested?" },
  { id: "capability_change", question: "Did measured capability improve on held-out tasks?" },
  { id: "regression_check", question: "Did other capabilities regress?" },
  { id: "retention_status", question: "Was the improvement retained over time?" },
  { id: "resource_cost", question: "What did the session consume in time, tokens and money?" },
  { id: "consolidation_provenance", question: "What changed in memory or policy, with what lineage and provenance?" }
]);

export function buildSessionInspection(session) {
  if (!session || typeof session !== "object") return null;
  const stage = name => session.stage_history?.find(s => s.stage === name) || null;
  const sTest = stage("test"), sEval = stage("evaluate"), sCons = stage("consolidate");
  const resource = session.resource_summary || {
    external_model_calls: session.reassess ? undefined : 0,
    note: session.status === "running" ? "Session still running" : "Derived from stage metadata and capability matrix when available"
  };
  const teachData = stage("teach")?.data || {};
  const implData = stage("implement")?.data || {};
  const answers = {
    teacher_identity: {
      teacher_id: session.teacher?.id || null,
      label: session.teacher?.label || null,
      kind: session.teacher?.kind || null,
      model: session.teacher?.model || null,
      external_model_used: session.provenance?.external_model_used === true,
      attribution_note: session.teacher?.kind === "manual_intake"
        ? "Supplied by human operator intake; not attributed to any external AI model."
        : "External teacher model API output inside the training adapter only; never Vishn native runtime intelligence."
    },
    lesson_objective: {
      objective: session.objective || null,
      domain: session.domain || null,
      lesson: teachData.lesson ? {
        subject: teachData.lesson.subject,
        explanation: teachData.lesson.explanation,
        diagnosis: teachData.lesson.diagnosis,
        suggested_prior: teachData.lesson.suggested_prior,
        macro_candidates: teachData.lesson.macro_candidates
      } : null,
      blocker_explanation: session.blockers?.length ? session.blockers : null
    },
    teacher_contribution: session.provenance?.teacher_contribution || [],
    vishn_independent_work: {
      contributions: session.provenance?.vishn_independent_contribution || [],
      quiz_answers: stage("question")?.data?.quiz || [],
      independent_exercise_transfer: sTest?.data?.vishn_independent_exercise_transfer || [],
      teacher_exercises_verified: sTest?.data?.exercise_verification
        ? `${sTest.data.exercise_verification.teacher_solutions_verified}/${sTest.data.exercise_verification.exercise_count}`
        : null
    },
    verification_method: {
      exercise_verification: sTest?.data?.exercise_verification || null,
      macro_invariant_failures: sTest?.data?.macro_invariant_failures || [],
      validation_dataset_sha256: session.promotion?.validation_task_count != null ? {
        baseline_dataset_sha256: session.promotion.baseline_dataset_sha256,
        candidate_dataset_sha256: session.promotion.candidate_dataset_sha256,
        validation_task_count: session.promotion.validation_task_count,
        teaching_validation_overlap_detected: session.promotion.teaching_validation_overlap_detected
      } : null,
      paired_statistic: session.promotion ? {
        test: "two-sided exact McNemar sign test on discordant held-out tasks",
        mcnemar_exact_p: session.promotion.mcnemar_exact_p,
        min_gain_required: session.promotion.min_gain ?? null
      } : null
    },
    capability_change: session.promotion ? {
      baseline_solve_rate: session.promotion.baseline_solve_rate,
      candidate_solve_rate: session.promotion.candidate_solve_rate,
      solve_rate_delta: session.promotion.solve_rate_delta,
      accepted: session.promotion.accepted,
      reassess: session.reassess || null
    } : { accepted: false, reason: session.status, blockers: session.blockers || [] },
    regression_check: session.promotion ? {
      regressions: session.promotion.regressions || [],
      regression_count: (session.promotion.regressions || []).length,
      constitutional_decision: session.promotion.constitutional_decision?.decision || null
    } : { checked: false, reason: session.status },
    retention_status: session.retention || { status: "unknown" },
    resource_cost: resource,
    consolidation_provenance: {
      consolidated: sCons?.data?.consolidated ?? false,
      active_policy_version_after: sCons?.data?.active_policy_version_after ?? null,
      candidate_policy_sha256: implData.candidate_policy_sha256 || null,
      parent_policy_sha256: implData.parent_policy_sha256 || null,
      policy_version: implData.version || null,
      macro_rejections: implData.macro_rejections || [],
      private_record: session.provenance?.private_record !== false,
      repository_commit_allowed: session.provenance?.repository_commit_allowed === true
    }
  };
  return {
    session_id: session.id,
    status: session.status,
    current_stage: session.current_stage,
    started_at: session.started_at,
    completed_at: session.completed_at,
    cycle_stages: (session.stage_history || []).map(h => ({ stage: h.stage, status: h.status, summary: h.summary, duration_ms: h.duration_ms })),
    questions: SESSION_INSPECTION_QUESTIONS.map(q => ({ ...q, answer: answers[q.id] })),
    blockers: session.blockers || [],
    errors: session.errors || []
  };
}

export function summarizeSessionForList(session) {
  return {
    id: session.id,
    started_at: session.started_at,
    completed_at: session.completed_at,
    status: session.status,
    domain: session.domain,
    objective: session.objective,
    teacher: session.teacher ? { id: session.teacher.id, label: session.teacher.label, kind: session.teacher.kind, model: session.teacher.model } : null,
    external_model_used: session.provenance?.external_model_used === true,
    baseline_solve_rate: session.assess?.baseline_solve_rate ?? null,
    promotion_accepted: session.promotion?.accepted ?? false,
    solve_rate_delta: session.promotion?.solve_rate_delta ?? null,
    mcnemar_exact_p: session.promotion?.mcnemar_exact_p ?? null,
    retention_status: session.retention?.status || "unknown",
    blocker_codes: (session.blockers || []).map(b => b.code || String(b)).slice(0, 6),
    stages_completed: (session.stage_history || []).filter(s => s.status === "completed").length
  };
}
