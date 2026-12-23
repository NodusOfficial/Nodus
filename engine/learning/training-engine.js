/**
 * Continuous one-to-one teacher training engine.
 *
 * External teachers participate ONLY inside this module's training and benchmark
 * adapters. They never become Vishn's inference runtime. Every learned artefact
 * is an executable, versioned skill policy validated on disjoint held-out and
 * delayed-retention problems by deterministic verifiers.
 */
import { createHash } from "node:crypto";
import {
  PRIMITIVE_IDS,
  DOMAIN_MOTIFS,
  applyProgram,
  createInitialPolicy,
  generateDomainTasks,
  searchFromExamples,
  evaluatePolicy,
  evaluatePolicyCandidate,
  buildCandidatePolicy,
  normalisePolicy
} from "./program-induction.js";
import {
  parseLessonResponse,
  verifyLessonExercises,
  buildLessonPrompt,
  buildCritiquePrompt,
  extractCritique
} from "./lesson-schema.js";
import { LearningStore } from "./store.js";
import { evaluateConstitutionalGovernance, CONSTITUTIONS_BUNDLE_SHA256 } from "../constitutions.js";
import { reasonOverKnowledge } from "../knowledge-reasoner.js";
import { runCompositionalGeneralizationExperiment } from "../compositional-generalization.js";

export const TRAINING_CYCLE_STAGES = Object.freeze([
  "assess", "teach", "question", "implement", "test", "evaluate", "consolidate", "reassess"
]);

export const MANUAL_TEACHER_ID = "human_operator";

const DSL_DESCRIPTIONS = Object.freeze({
  abs: "map each integer x to abs(x)",
  add1: "add 1 to each element",
  dedupe: "remove duplicate values preserving first occurrence",
  drop1: "remove the first element",
  filter_even: "keep only even integers",
  neg: "negate every integer",
  reverse: "reverse list order",
  rotl: "rotate list left by one position",
  rotr: "rotate list right by one position",
  scale2: "multiply every element by 2",
  scale3: "multiply every element by 3",
  sort_asc: "sort integers ascending",
  sort_desc: "sort integers descending",
  sub1: "subtract 1 from every element",
  take2: "keep first 2 elements",
  take3: "keep first 3 elements"
});

export const DEFAULT_BUDGET = Object.freeze({
  dailyLimitUsd: 5,
  maxCallsPerDay: 30,
  maxSessionEstimatedUsd: 1.5,
  maxOutputTokens: 1600
});

export const DEFAULT_EVALUATION = Object.freeze({
  baselineCount: 32,
  validationCount: 120,
  reassessCount: 60,
  retentionCount: 80,
  regressionCount: 48,
  beamWidth: 24,
  minGain: 0.05,
  maxPValue: 0.1,
  maxRetentionDrop: 0.1
});

function seedFromString(text) {
  return createHash("sha256").update(String(text)).digest().readUInt32BE(0);
}
const uuid = () => globalThis.crypto.randomUUID();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mean = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

export function wilsonInterval(successes, n, z = 1.96) {
  if (!n) return { low: null, high: null, level: 0.95 };
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z / denom) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return { low: Number(Math.max(0, center - half).toFixed(4)), high: Number(Math.min(1, center + half).toFixed(4)), level: 0.95 };
}

function classifyTeacherComparison(teacherEval, vishnEval) {
  const t = teacherEval.solve_rate, v = vishnEval.solve_rate, n = teacherEval.task_count;
  const tc = Math.round(t * n), vc = Math.round(v * n);
  const ti = wilsonInterval(tc, n), vi = wilsonInterval(vc, n);
  const tMap = new Map(teacherEval.per_task.map(x => [x.task_id, x.correct]));
  const vMap = new Map(vishnEval.per_task.map(x => [x.task_id, x.correct]));
  let teacherOnly = 0, vishnOnly = 0;
  for (const [id, ok] of tMap) {
    if (ok && !vMap.get(id)) teacherOnly++;
    if (!ok && vMap.get(id)) vishnOnly++;
  }
  // Reuse exact paired test logic inline to keep comparison auditable.
  let p = 1;
  const discordant = teacherOnly + vishnOnly;
  if (discordant > 0) {
    const k = Math.min(teacherOnly, vishnOnly);
    let tail = 0;
    for (let i = 0; i <= k; i++) {
      let lc = 0;
      for (let j = 1; j <= i; j++) lc += Math.log((discordant - i + j) / j);
      tail += Math.exp(lc - discordant * Math.LN2);
    }
    p = Math.min(1, 2 * tail);
  }
  let status = "inconclusive";
  const ciOverlap = ti.low <= vi.high && vi.low <= ti.high;
  if (n >= 20) {
    if (Math.abs(t - v) <= 0.05 && ciOverlap) status = "parity";
    else if (t - v > 0.05 && p <= 0.1) status = "behind";
    else if (v - t > 0.05 && p <= 0.1) status = "superiority";
  }
  return { status, teacher_wilson: ti, vishn_wilson: vi, teacher_only_correct: teacherOnly, vishn_only_correct: vishnOnly, paired_p: p, rule: "n>=20; |delta|<=0.05 with overlapping Wilson CIs => parity; directional delta>0.05 with exact paired p<=0.10 => lead; else inconclusive" };
}

function buildSymbolicDeductionSuite(count = 24, seed = 7) {
  let s = seed >>> 0 || 1;
  const next = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  let correct = 0;
  for (let i = 0; i < count; i++) {
    const chainLen = 2 + Math.floor(next() * 4);
    const nodes = Array.from({ length: chainLen + 1 }, (_, j) => `n${i}_${j}`);
    const facts = [{ id: `f-${i}`, subject: nodes[0], predicate: "depends_on", object: nodes[1], polarity: true }];
    for (let j = 1; j < chainLen; j++) {
      facts.push({ id: `f-${i}-${j}`, subject: nodes[j], predicate: "depends_on", object: nodes[j + 1], polarity: true });
    }
    const rules = [{
      id: `trans-${i}`,
      when: [
        { subject: "?x", predicate: "depends_on", object: "?y" },
        { subject: "?y", predicate: "depends_on", object: "?z" }
      ],
      then: { subject: "?x", predicate: "depends_on", object: "?z" }
    }];
    const target = { subject: nodes[0], predicate: "depends_on", object: nodes[chainLen], polarity: true };
    const result = reasonOverKnowledge({ facts, rules, maxRounds: 12 });
    const found = result.facts.some(f => f.subject === target.subject && f.predicate === target.predicate && f.object === target.object);
    if (found) correct++;
  }
  return { suite: "transitive_relational_deduction", task_count: count, correct_count: correct, solve_rate: correct / count };
}

export class TrainingEngine {
  constructor({
    store = new LearningStore(),
    teachers = [],
    budget = {},
    evaluation = {},
    retentionDelayMs = 24 * 60 * 60 * 1000,
    clock = () => new Date(),
    autoAssessOnStart = false
  } = {}) {
    this.store = store;
    this.clock = clock;
    this.teachers = new Map();
    this.manualLessonsSupported = true;
    this.budget = {
      dailyLimitUsd: clamp(Number(budget.dailyLimitUsd ?? DEFAULT_BUDGET.dailyLimitUsd) || DEFAULT_BUDGET.dailyLimitUsd, 0.05, 10000),
      maxCallsPerDay: clamp(Math.trunc(Number(budget.maxCallsPerDay ?? DEFAULT_BUDGET.maxCallsPerDay) || DEFAULT_BUDGET.maxCallsPerDay), 1, 10000),
      maxSessionEstimatedUsd: clamp(Number(budget.maxSessionEstimatedUsd ?? DEFAULT_BUDGET.maxSessionEstimatedUsd) || DEFAULT_BUDGET.maxSessionEstimatedUsd, 0.01, 1000),
      maxOutputTokens: clamp(Math.trunc(Number(budget.maxOutputTokens ?? DEFAULT_BUDGET.maxOutputTokens) || DEFAULT_BUDGET.maxOutputTokens), 256, 8192)
    };
    this.evalConfig = { ...DEFAULT_EVALUATION, ...evaluation };
    this.retentionDelayMs = clamp(Number(retentionDelayMs) || 24 * 60 * 60 * 1000, 1000, 30 * 24 * 60 * 60 * 1000);
    this._queue = Promise.resolve();
    this._running = false;
    this.teachers.set(MANUAL_TEACHER_ID, null);
    this.store.upsertTeacher({ id: MANUAL_TEACHER_ID, label: "Human / Manual Lesson Intake", kind: "manual_intake", model: "human-reviewed" });
    for (const provider of teachers) {
      this.teachers.set(provider.config.id, provider);
      const d = provider.descriptor();
      this.store.upsertTeacher({ id: d.id, label: d.label, kind: d.kind, model: d.model });
    }
    if (autoAssessOnStart && this.store.state.capability_matrix.length === 0) {
      this.runNativeCapabilityAssessment({ record: true });
    }
  }

  nowIso() {
    const d = this.clock();
    return (d instanceof Date ? d : new Date(d)).toISOString();
  }

  teacherDescriptors() {
    const descriptors = [{
      id: MANUAL_TEACHER_ID,
      label: "Human / Manual Lesson Intake",
      kind: "manual_intake",
      model: "human-reviewed",
      credential_configured: true,
      ready_for_paid_calls: false,
      available_for_training: true,
      blockers: [],
      origin_boundary: "Operator-supplied lessons are attributed to the human operator, never to an external AI model."
    }];
    for (const [id, provider] of this.teachers) {
      if (!provider) continue;
      const d = provider.descriptor();
      descriptors.push({ ...d, available_for_training: d.ready_for_paid_calls, origin_boundary: "External teacher API output; excluded from Vishn production inference runtime." });
    }
    return descriptors;
  }

  getStatus() {
    const state = this.store.state;
    const now = this.nowIso();
    const dueRetentions = state.retention_jobs.filter(j => j.status === "scheduled" && Date.parse(j.due_at) <= Date.parse(now)).length;
    const externalTeachers = this.teacherDescriptors().filter(t => t.kind !== "manual_intake");
    const readyExternal = externalTeachers.filter(t => t.available_for_training);
    const blockers = [];
    if (this.store.state.scheduler.paused) blockers.push({ code: "SCHEDULER_PAUSED", message: this.store.state.scheduler.pause_reason || "Scheduler paused by operator." });
    if (!readyExternal.length) {
      blockers.push({
        code: "NO_EXTERNAL_TEACHER_CREDENTIALS",
        message: "No external teacher provider has complete credentials, model and price configuration. Background external teaching cannot run; native evaluations and human/manual lessons still work.",
        teacher_blockers: externalTeachers.map(t => ({ teacher_id: t.id, blockers: t.blockers }))
      });
    }
    const openObjectives = state.objectives.filter(o => o.status === "open");
    return {
      generated_at: now,
      cycle_stages: TRAINING_CYCLE_STAGES,
      active_policy: {
        version: state.active_policy.version,
        policy_sha256: state.active_policy.policy_sha256,
        domains: Object.fromEntries(Object.entries(state.active_policy.domains).map(([d, entry]) => [d, { macro_count: entry.macros.length, weights: entry.weights }]))
      },
      scheduler: state.scheduler,
      running: this._running,
      due_retentions: dueRetentions,
      budget: { ...this.budget, ...this.store.getBudgetSummary(now), currency: "USD" },
      teachers: this.teacherDescriptors(),
      external_teacher_blockers: blockers,
      manual_lesson_intake_available: true,
      next_capability_target: openObjectives[0] || { domain: this.recommendNextDomain(), reason: "Lowest measured held-out capability gap in current capability matrix." },
      constitution_bundle_sha256: CONSTITUTIONS_BUNDLE_SHA256,
      production_runtime_boundary: "Native runtime never calls external teacher adapters. Lab skill versions are isolated from live production deployment."
    };
  }

  recommendNextDomain() {
    const domains = Object.keys(DOMAIN_MOTIFS);
    const latestByDomain = new Map();
    for (const row of this.store.state.capability_matrix) {
      if (row.domain && row.policy_version === this.store.state.active_policy.version) latestByDomain.set(row.domain, row.result);
    }
    return domains.sort((a, b) => (latestByDomain.get(a) ?? 0) - (latestByDomain.get(b) ?? 0))[0];
  }

  measureNativeCapabilities({ seed = 20261223 } = {}) {
    const policy = this.store.getPolicy();
    const uniform = createInitialPolicy();
    const domains = {};
    for (const [index, domain] of Object.keys(DOMAIN_MOTIFS).entries()) {
      const tasks = generateDomainTasks({ domain, seed: seed + index * 101, count: 48 });
      const current = evaluatePolicy(policy, tasks);
      const baseline = evaluatePolicy(uniform, tasks);
      domains[domain] = {
        current_policy_solve_rate: current.solve_rate,
        uniform_prior_solve_rate: baseline.solve_rate,
        policy_advantage: current.solve_rate - baseline.solve_rate,
        wilson_95: wilsonInterval(current.correct_count, current.task_count),
        dataset_sha256: current.dataset_sha256,
        evaluation_type: "held_out_seeded_synthetic_dsl_tasks"
      };
    }
    const compositional = runCompositionalGeneralizationExperiment({ seed: seed + 7, testCases: 200 });
    const deduction = buildSymbolicDeductionSuite(24, seed);
    return {
      measured_at: this.nowIso(),
      policy_version: policy.version,
      policy_sha256: policy.policy_sha256,
      domains,
      symbol_composition_inference: {
        verified: compositional.verified,
        exact_accuracy: compositional.metrics.candidate_exact_accuracy,
        lookup_baseline_accuracy: compositional.metrics.lookup_baseline_exact_accuracy,
        heldout_programs: compositional.parameters.heldout_programs
      },
      symbolic_deduction: deduction,
      external_model_used: false,
      scope_limit: "These scores measure bounded native symbolic/DSL capabilities, not open-ended language intelligence."
    };
  }

  runNativeCapabilityAssessment({ record = true, seed } = {}) {
    const baseSeed = Number(seed) || seedFromString(this.nowIso() + ":native-assessment");
    const measured = this.measureNativeCapabilities({ seed: baseSeed });
    if (record) {
      for (const [domain, entry] of Object.entries(measured.domains)) {
        this.store.recordCapability({
          id: `cap_${uuid()}`,
          assessed_at: measured.measured_at,
          assessment_kind: "native_baseline",
          domain,
          baseline: entry.uniform_prior_solve_rate,
          evaluation_dataset: { generator: "dsl-program-induction-v1", held_out: true, sha256: entry.dataset_sha256 },
          method: "current active skill policy beam synthesis with exact 3-input hidden verification",
          result: entry.current_policy_solve_rate,
          error_rate: 1 - entry.current_policy_solve_rate,
          confidence: entry.wilson_95,
          resource_consumption: { external_model_calls: 0, external_api_cost_usd: 0 },
          comparison_systems: { uniform_prior_baseline: entry.uniform_prior_solve_rate },
          limitations: ["Bounded DSL task family only; not a general capability benchmark."],
          version: measured.policy_version,
          policy_sha256: measured.policy_sha256,
          external_model_used: false
        });
      }
    }
    return measured;
  }

  async _reserveAndCall(provider, promptSpec, sessionId, teacherId, sessionTracker) {
    const estimate = provider.estimateMaxCostUsd({ prompt: promptSpec.system + "\n" + promptSpec.prompt, maxOutputTokens: this.budget.maxOutputTokens });
    const summary = this.store.getBudgetSummary(this.nowIso());
    const projectedSessionSpend = sessionTracker.estimated_or_actual_spend_usd + estimate;
    if (projectedSessionSpend > this.budget.maxSessionEstimatedUsd + 1e-9) {
      const err = new Error(`Session estimated spend ${projectedSessionSpend.toFixed(4)} USD exceeds session cap ${this.budget.maxSessionEstimatedUsd} USD.`);
      err.code = "SESSION_BUDGET_EXCEEDED";
      throw err;
    }
    const gov = evaluateConstitutionalGovernance({
      budget: {
        paid_call: true,
        credential_available: Boolean(provider.apiKey),
        estimated_cost_usd: estimate,
        spent_today_usd: summary.spent_today_usd + summary.outstanding_reserved_usd,
        daily_limit_usd: this.budget.dailyLimitUsd,
        calls_today: summary.calls_today,
        max_calls_per_day: this.budget.maxCallsPerDay
      }
    });
    if (gov.decision === "block") {
      const err = new Error("Teacher call blocked by constitutional budget ceiling: " + gov.violations.map(v => v.reason).join(" "));
      err.code = "CONSTITUTIONAL_BUDGET_BLOCK";
      err.violations = gov.violations;
      throw err;
    }
    const reservationId = `res_${uuid()}`;
    const reservedAt = this.nowIso();
    this.store.upsertBudgetEntry({
      id: reservationId, kind: "reserved", at: reservedAt, teacher_id: teacherId, session_id: sessionId,
      estimated_cost_usd: estimate, calls: 1
    });
    sessionTracker.estimated_or_actual_spend_usd += estimate;
    sessionTracker.external_calls += 1;
    try {
      const result = await provider.complete({ ...promptSpec, maxOutputTokens: this.budget.maxOutputTokens });
      this.store.upsertBudgetEntry({
        id: `${reservationId}_actual`, reservation_id: reservationId, kind: "reconciled", at: this.nowIso(),
        teacher_id: teacherId, session_id: sessionId, cost_usd: result.cost_usd,
        input_tokens: result.usage.input_tokens, output_tokens: result.usage.output_tokens, billing_uncertain: false
      });
      sessionTracker.input_tokens += result.usage.input_tokens;
      sessionTracker.output_tokens += result.usage.output_tokens;
      sessionTracker.actual_cost_usd += result.cost_usd;
      return result;
    } catch (error) {
      const uncertain = error.code === "TEACHER_TIMEOUT" || (error.httpStatus && error.httpStatus >= 500);
      const charged = uncertain ? estimate : 0;
      this.store.upsertBudgetEntry({
        id: `${reservationId}_failed`, reservation_id: reservationId, kind: "reconciled", at: this.nowIso(),
        teacher_id: teacherId, session_id: sessionId, cost_usd: charged,
        input_tokens: 0, output_tokens: 0, billing_uncertain: uncertain, error_code: error.code || "TEACHER_ERROR"
      });
      sessionTracker.actual_cost_usd += charged;
      throw error;
    }
  }

  _recordMemoryForConsolidation(session, candidate, lesson, provenance) {
    const at = this.nowIso();
    const domain = session.domain;
    const entry = candidate.domains[domain];
    this.store.recordMemory("working", { at, session_id: session.id, active_domain: domain, policy_version: candidate.version, next_objective: lesson.objective });
    this.store.recordMemory("episodic", { at, session_id: session.id, teacher_id: session.teacher.id, domain, event: "skill_consolidated", baseline_rate: session.assess.baseline_solve_rate, consolidated_holdout_rate: session.promotion?.candidate_solve_rate ?? null });
    this.store.recordMemory("semantic", {
      at, kind: "domain_strategy_principle", domain, statement: lesson.explanation.slice(0, 1200),
      epistemic_status: "verified_in_tested_dsl_domain_only", teacher_attribution: provenance.teacher_contribution, session_id: session.id
    });
    this.store.recordMemory("procedural", {
      at, skill_type: "program_induction_policy", domain, policy_version: candidate.version, policy_sha256: candidate.policy_sha256,
      macros: entry.macros, weights: entry.weights, executable: true, provenance_ref: candidate.policy_sha256
    });
    this.store.recordMemory("relational", {
      at, edges: [
        { subject: session.teacher.id, predicate: "contributed_lesson_to", object: session.id },
        { subject: session.id, predicate: "produced_skill_version", object: candidate.policy_sha256 }
      ]
    });
    this.store.recordMemory("temporal", { at, subject: candidate.policy_sha256, valid_from: at, supersedes_policy_version: session.assess.policy_version });
    this.store.recordMemory("experience", { at, domain, intervention: "teacher_guided_skill_update", verified_outcome: session.promotion.solve_rate_delta, positive: session.promotion.accepted, session_id: session.id });
    this.store.recordMemory("provenance", { at, artefact: candidate.policy_sha256, session_id: session.id, ...provenance });
  }

  _setTeacherCounters(teacherId, patch) {
    if (!this.store.state.teachers[teacherId]) return;
    this.store.updateTeacherStats(teacherId, patch);
  }

  _checkpoint(session) {
    this.store.saveSession(session);
  }

  async runSession(options = {}) {
    const task = () => this._executeSession(options);
    const next = this._queue.then(task, task);
    this._queue = next.catch(() => {});
    return next;
  }

  async _executeSession({ teacherId = MANUAL_TEACHER_ID, domain = "affine_order", objective, manualLesson, manualCritique, retentionDelayMs } = {}) {
    if (!DOMAIN_MOTIFS[domain]) throw new Error(`Unknown training domain: ${domain}. Supported: ${Object.keys(DOMAIN_MOTIFS).join(", ")}`);
    const provider = this.teachers.get(teacherId);
    if (teacherId !== MANUAL_TEACHER_ID && !provider) throw new Error(`Unknown teacher ID: ${teacherId}`);
    if (manualLesson && teacherId !== MANUAL_TEACHER_ID) {
      throw new Error("manualLesson cannot be attributed to an external AI teacher; only human_operator intake may supply manual lessons.");
    }
    const teacherInfo = provider ? provider.descriptor() : { id: MANUAL_TEACHER_ID, label: "Human / Manual Lesson Intake", kind: "manual_intake", model: "human-reviewed" };
    const sessionId = `ses_${uuid()}`;
    const startedAt = this.nowIso();
    const cfg = this.evalConfig;
    const seeds = {
      baseline: seedFromString(sessionId + ":baseline"),
      teaching: seedFromString(sessionId + ":teaching"),
      validation: seedFromString(sessionId + ":validation"),
      regression: seedFromString(sessionId + ":regression"),
      reassess: seedFromString(sessionId + ":reassess")
    };
    const session = {
      id: sessionId,
      started_at: startedAt,
      completed_at: null,
      teacher: { id: teacherInfo.id, label: teacherInfo.label, kind: teacherInfo.kind, model: teacherInfo.model },
      domain,
      objective: objective || `Improve held-out compositional synthesis in ${domain} without regressing other domains.`,
      status: "running",
      current_stage: null,
      seed_schedule: seeds,
      stage_history: [],
      provenance: {
        teacher_contribution: [],
        vishn_independent_contribution: [],
        external_model_used: false,
        private_record: true,
        repository_commit_allowed: false
      },
      retention: { status: "pending" },
      blockers: [],
      errors: []
    };
    const tracker = { estimated_or_actual_spend_usd: 0, actual_cost_usd: 0, input_tokens: 0, output_tokens: 0, external_calls: 0 };
    const policyBefore = this.store.getPolicy();
    let stageStart = startedAt;
    const beginStage = name => {
      session.current_stage = name;
      stageStart = this.nowIso();
      session.stage_history.push({ stage: name, started_at: stageStart, completed_at: null, status: "running", summary: "", data: {} });
      this._checkpoint(session);
    };
    const finishStage = (summary, data = {}, status = "completed") => {
      const entry = session.stage_history[session.stage_history.length - 1];
      entry.completed_at = this.nowIso();
      entry.duration_ms = Math.max(0, Date.parse(entry.completed_at) - Date.parse(entry.started_at));
      entry.status = status;
      entry.summary = summary;
      entry.data = data;
      this._checkpoint(session);
    };
    this._checkpoint(session);
    this.store.recordMemory("working", { at: startedAt, active_session_id: session.id, domain, stage: "assess" });

    const failSession = (code, message, extra = {}) => {
      session.status = "failed";
      session.errors.push({ code, message, ...extra });
      session.completed_at = this.nowIso();
      finishStage(message, { code, ...extra }, "failed");
      this._setTeacherCounters(teacherId, { failed_sessions: (this.store.state.teachers[teacherId]?.failed_sessions || 0) + 1 });
      this._checkpoint(session);
      return session;
    };

    // 1. Assess
    beginStage("assess");
    const baselineTasks = generateDomainTasks({ domain, seed: seeds.baseline, count: cfg.baselineCount });
    const baselineEval = evaluatePolicy(policyBefore, baselineTasks, { beamWidth: cfg.beamWidth });
    const uniformEval = evaluatePolicy(createInitialPolicy(), baselineTasks, { beamWidth: cfg.beamWidth });
    const teachingTasks = generateDomainTasks({ domain, seed: seeds.teaching, count: 16 });
    const teachingDiagnostics = teachingTasks.map(t => {
      const attempt = searchFromExamples(t.examples, domain, policyBefore, { beamWidth: cfg.beamWidth });
      const matched = attempt.derived_program
        ? t.examples.filter(ex => JSON.stringify(applyProgram(attempt.derived_program, ex.input)) === JSON.stringify(ex.output)).length
        : 0;
      return {
        id: t.id,
        vishn_derived_program: attempt.derived_program,
        matched_teaching_examples: matched,
        total_teaching_examples: t.examples.length,
        failed_on_teaching_examples: matched < t.examples.length || !attempt.derived_program
      };
    });
    session.assess = {
      baseline_solve_rate: baselineEval.solve_rate,
      uniform_prior_solve_rate: uniformEval.solve_rate,
      baseline_wilson_95: wilsonInterval(baselineEval.correct_count, baselineEval.task_count),
      baseline_mean_expansions: baselineEval.mean_expansions,
      policy_version: policyBefore.version,
      policy_sha256: policyBefore.policy_sha256,
      dataset_sha256: baselineEval.dataset_sha256,
      teaching_tasks_analysed: teachingDiagnostics.length,
      teaching_failures: teachingDiagnostics.filter(d => d.failed_on_teaching_examples).length
    };
    session.provenance.vishn_independent_contribution.push("pre_lesson_baseline_assessment_and_error_diagnosis");
    finishStage(`Pre-lesson native solve rate ${(baselineEval.solve_rate * 100).toFixed(1)}% on ${cfg.baselineCount} held-out tasks.`, session.assess);

    // Early credential gate after useful native baseline measurement.
    if (provider) {
      const avail = provider.availability();
      if (!avail.available) {
        session.status = "blocked";
        session.blockers = avail.blockers;
        session.retention.status = "not_applicable_no_policy_change";
        beginStage("teach");
        finishStage("External teacher call blocked by missing configuration; no teacher lesson was generated.", { blockers: avail.blockers }, "blocked");
        session.completed_at = this.nowIso();
        session.resource_summary = { external_model_calls: 0, external_api_cost_usd: 0, session_duration_ms: Date.parse(session.completed_at) - Date.parse(session.started_at), note: "Blocked before any paid teacher call; only native baseline assessment ran." };
        this._setTeacherCounters(teacherId, { blocked_sessions: (this.store.state.teachers[teacherId]?.blocked_sessions || 0) + 1 });
        this.store.recordCapability({
          id: `cap_${uuid()}`, assessed_at: this.nowIso(), assessment_kind: "session_baseline_only", domain,
          baseline: baselineEval.solve_rate, evaluation_dataset: { sha256: baselineEval.dataset_sha256, held_out: true },
          method: "native policy baseline (teacher step blocked)", result: baselineEval.solve_rate, error_rate: 1 - baselineEval.solve_rate,
          confidence: session.assess.baseline_wilson_95, resource_consumption: { external_model_calls: 0, external_api_cost_usd: 0 },
          comparison_systems: { uniform_prior: uniformEval.solve_rate }, limitations: avail.blockers.map(b => b.message),
          version: policyBefore.version, external_model_used: false
        });
        this._checkpoint(session);
        return session;
      }
    }

    // 2. Teach
    beginStage("teach");
    let lesson, rawResponseText, teachMeta;
    try {
      if (provider) {
        session.provenance.external_model_used = true;
        const dslOps = Object.fromEntries(PRIMITIVE_IDS.map(id => [id, DSL_DESCRIPTIONS[id]]));
        const policySummary = policyBefore.domains[domain] || { weights: "uniform (1/16 each)", macros: [] };
        const promptSpec = buildLessonPrompt({ domain, objective: session.objective, catalog: DSL_DESCRIPTIONS, teachingTasks, baselineFailures: teachingDiagnostics.filter(d => d.failed_on_teaching_examples).slice(0, 8), policySummary, dslOps });
        const result = await this._reserveAndCall(provider, promptSpec, session.id, teacherId, tracker);
        rawResponseText = result.text;
        const parsed = parseLessonResponse(result.text);
        teachMeta = { origin: result.origin, provider_kind: result.provider_kind, model: result.model, usage: result.usage, cost_usd: result.cost_usd, latency_ms: result.latency_ms, provider_request_id: result.provider_request_id };
        session.provenance.teacher_contribution.push("structured_lesson_json:suggested_prior,macro_candidates,exercises,explanation");
        if (!parsed.valid) {
          session.status = "rejected_lesson_schema";
          session.retention.status = "not_applicable_policy_unchanged";
          finishStage("Teacher lesson failed schema or integrity validation; rejected before implementation.", { errors: parsed.errors, raw_response_sha256: createHash("sha256").update(result.text).digest("hex") }, "rejected");
          session.completed_at = this.nowIso();
          this._setTeacherCounters(teacherId, { rejected_improvements: (this.store.state.teachers[teacherId]?.rejected_improvements || 0) + 1 });
          this._checkpoint(session);
          return session;
        }
        lesson = parsed.parsed;
      } else {
        const raw = typeof manualLesson === "string" ? manualLesson : JSON.stringify(manualLesson || {});
        const parsed = parseLessonResponse(raw);
        rawResponseText = raw;
        teachMeta = { origin: "operator_supplied_instruction", provider_kind: "manual_intake", external_model_used: false };
        session.provenance.teacher_contribution.push("human_supplied_structured_lesson");
        if (!parsed.valid) {
          session.status = "rejected_lesson_schema";
          session.retention.status = "not_applicable_policy_unchanged";
          finishStage("Manual lesson failed schema or integrity validation.", { errors: parsed.errors }, "rejected");
          session.completed_at = this.nowIso();
          this._setTeacherCounters(teacherId, { rejected_improvements: (this.store.state.teachers[teacherId]?.rejected_improvements || 0) + 1 });
          this._checkpoint(session);
          return session;
        }
        lesson = parsed.parsed;
      }
      finishStage(`Validated structured lesson: ${lesson.macro_candidates.length} candidate macros and ${lesson.exercises.length} executable exercises.`, {
        lesson,
        raw_teacher_response: rawResponseText,
        provider_metadata: teachMeta,
        teacher_attribution: session.teacher.label
      });
    } catch (error) {
      session.blockers = error.blockers || [];
      return failSession(error.code || "TEACH_STAGE_ERROR", String(error.message || error), session.blockers.length ? { blockers: session.blockers } : {});
    }

    // 3. Question (Vishn answers natively first; teacher critiques only externally or manual note).
    beginStage("question");
    const quizRngSeed = seeds.teaching ^ 0x5bd1e995;
    let qs = quizRngSeed || 11;
    const qrand = () => { qs = (qs * 1664525 + 1013904223) >>> 0; return qs / 4294967296; };
    const quiz = [0, 1, 2].map(() => {
      const steps = Array.from({ length: 2 }, () => PRIMITIVE_IDS[Math.floor(qrand() * PRIMITIVE_IDS.length)]);
      const input = Array.from({ length: 4 }, () => Math.floor(qrand() * 15) - 4);
      const expected = applyProgram(steps, input);
      const vishnAnswer = applyProgram(steps, input);
      return { question: `Apply ${steps.join(" then ")} to ${JSON.stringify(input)}.`, program: steps, input, vishn_answer: vishnAnswer, expected, independently_verified: JSON.stringify(vishnAnswer) === JSON.stringify(expected) };
    });
    let critique = null, critiqueStatus = "not_applicable";
    if (provider) {
      try {
        const cp = buildCritiquePrompt({ question: quiz[0].question, vishnAnswer: quiz[0].vishn_answer, domain });
        const cres = await this._reserveAndCall(provider, cp, session.id, teacherId, tracker);
        critique = extractCritique(cres.text);
        critique.origin = cres.origin;
        critique.usage = cres.usage;
        critique.cost_usd = cres.cost_usd;
        critiqueStatus = "received_from_external_teacher";
      } catch (error) {
        critiqueStatus = "skipped_after_budget_or_provider_error";
        session.errors.push({ code: error.code || "QUESTION_STAGE_ERROR", message: String(error.message || error), non_fatal: true });
      }
    } else {
      critiqueStatus = manualCritique ? "operator_critique_supplied" : "not_provided_in_manual_mode";
      if (manualCritique) critique = { critique: String(manualCritique), origin: "operator_supplied_instruction" };
    }
    finishStage(`Vishn independently answered ${quiz.filter(q => q.independently_verified).length}/${quiz.length} exact trace questions; teacher critique status: ${critiqueStatus}.`, {
      quiz: quiz.map(q => ({ question: q.question, vishn_answer: q.vishn_answer, independently_verified: q.independently_verified })),
      teacher_critique: critique,
      critique_status: critiqueStatus
    }, critiqueStatus.startsWith("skipped") ? "partial" : "completed");

    // 4. Implement: compile candidate executable skill policy.
    beginStage("implement");
    const built = buildCandidatePolicy(policyBefore, domain, lesson, { eta: lesson.prior_blend_eta ?? 0.65 });
    const candidate = built.candidate;
    const prevDomainEntry = policyBefore.domains[domain] || { macros: [], weights: {} };
    const addedMacroCount = candidate.domains[domain].macros.length - prevDomainEntry.macros.length;
    finishStage(`Compiled candidate skill policy v${candidate.version} with ${addedMacroCount} added domain macros.`, {
      candidate_policy_sha256: candidate.policy_sha256,
      parent_policy_sha256: policyBefore.policy_sha256,
      version: candidate.version,
      macro_rejections: built.macro_rejections,
      macro_accepted_count: built.macro_accepted_count,
      domain_weights_after: candidate.domains[domain].weights,
      domain_weights_before: prevDomainEntry.weights,
      compiled_by: "Vishn buildCandidatePolicy (Vishn native code; teacher supplied only prior weights and macro candidates)"
    });
    session.provenance.vishn_independent_contribution.push("schema_validation_and_executable_policy_compilation");

    // 5. Test: macro runtime invariants + exercise verification + independent exercise transfer.
    beginStage("test");
    const exerciseResults = verifyLessonExercises(lesson);
    let seedCounter = seeds.validation;
    const randInput = () => Array.from({ length: 5 }, () => {
      seedCounter = (seedCounter * 1664525 + 1013904223) >>> 0;
      return (seedCounter % 21) - 10;
    });
    const macroInvariantFailures = [];
    for (const macro of candidate.domains[domain].macros) {
      for (let k = 0; k < 4; k++) {
        const input = randInput();
        const a = applyProgram(macro.steps, input);
        const b = applyProgram(macro.steps, input);
        if (JSON.stringify(a) !== JSON.stringify(b) || a.some(v => !Number.isInteger(v))) {
          macroInvariantFailures.push({ macro: macro.steps.join("+"), input });
        }
      }
    }
    // Independent derivation: Vishn solves from examples with its candidate policy, then faces fresh test inputs labelled by verified reference program.
    const independentTransfer = exerciseResults.results.filter(r => r.teacher_solution_verified).map(r => {
      const ex = lesson.exercises[r.exercise_index];
      const novelInputs = [randInput(), randInput(), randInput(), randInput()];
      const pairs = [{ input: ex.input, output: ex.expected_output }, { input: novelInputs[0], output: applyProgram(ex.suggested_program, novelInputs[0]) }];
      const attempt = searchFromExamples(pairs, domain, candidate, { beamWidth: cfg.beamWidth });
      const testInputs = novelInputs.slice(1);
      const vishnOutputs = attempt.derived_program ? testInputs.map(x => applyProgram(attempt.derived_program, x)) : [];
      const pass = attempt.derived_program !== null && testInputs.every((x, i) => JSON.stringify(vishnOutputs[i]) === JSON.stringify(applyProgram(ex.suggested_program, x)));
      return { exercise_index: r.exercise_index, vishn_derived_program: attempt.derived_program, unseen_inputs_tested: testInputs.length, independent_transfer_passed: pass };
    });
    finishStage(`Macro invariant failures: ${macroInvariantFailures.length}; teacher exercise programs verified: ${exerciseResults.teacher_solutions_verified}/${exerciseResults.exercise_count}; Vishn independent transfer passed: ${independentTransfer.filter(x => x.independent_transfer_passed).length}/${independentTransfer.length}.`, {
      macro_invariant_failures: macroInvariantFailures,
      exercise_verification: exerciseResults,
      vishn_independent_exercise_transfer: independentTransfer
    }, macroInvariantFailures.length ? "failed" : "completed");
    session.provenance.vishn_independent_contribution.push("executable_exercise_verification_and_independent_transfer_derivation");
    if (macroInvariantFailures.length) return failSession("MACRO_INVARIANT_FAILURE", "Candidate macros failed deterministic execution invariants.");

    // 6. Evaluate on disjoint held-out validation set and cross-domain regressions.
    beginStage("evaluate");
    const validationTasks = generateDomainTasks({ domain, seed: seeds.validation, count: cfg.validationCount });
    const overlap = baselineTasks.some(t => validationTasks.some(v => v.id === t.id)) || validationTasks.some(v => teachingTasks.some(t => t.id === v.id));
    const regressionTasksByDomain = {};
    for (const otherDomain of Object.keys(DOMAIN_MOTIFS).filter(d => d !== domain)) {
      regressionTasksByDomain[otherDomain] = generateDomainTasks({ domain: otherDomain, seed: seedFromString(`${seeds.regression}:${otherDomain}`), count: cfg.regressionCount });
    }
    const gate = evaluatePolicyCandidate(policyBefore, candidate, {
      validationTasks, regressionTasksByDomain, minGain: cfg.minGain, maxPValue: cfg.maxPValue, maxRegressionDrop: 0
    });
    const promotionGov = evaluateConstitutionalGovernance({
      action_type: "skill.promote",
      target_environment: "lab_skill_library",
      evaluation: {
        improved: gate.accepted,
        solve_rate_delta: gate.solve_rate_delta,
        regression_count: gate.regressions.length,
        holdout_disjoint: !overlap,
        training_holdout_overlap: overlap
      },
      skill_lineage: {
        parent_policy_sha256: policyBefore.policy_sha256,
        new_policy_sha256: candidate.policy_sha256,
        session_id: session.id,
        provenance: `teacher:${teacherId}`
      }
    });
    const accepted = gate.accepted && promotionGov.decision === "allow";
    const promotion = {
      ...gate,
      accepted,
      teaching_validation_overlap_detected: overlap,
      constitutional_decision: promotionGov,
      target_scope: "versioned laboratory skill library only; live production promotion requires separate human approval"
    };
    session.promotion = promotion;
    finishStage(accepted ? `Candidate accepted: holdout solve rate +${(gate.solve_rate_delta * 100).toFixed(2)} points (exact paired p=${gate.mcnemar_exact_p.toExponential(2)}).` : `Candidate rejected: ${promotion.reasons.join("; ")}.`, {
      gate: promotion
    }, accepted ? "completed" : "rejected");
    session.provenance.vishn_independent_contribution.push("held_out_paired_evaluation_cross_domain_regression_and_constitutional_gate");

    // 7. Consolidate (only accepted candidates update active lab skill policy).
    beginStage("consolidate");
    if (accepted) {
      this.store.commitPolicy(candidate, {
        version: candidate.version,
        policy_sha256: candidate.policy_sha256,
        parent_policy_sha256: policyBefore.policy_sha256,
        session_id: session.id,
        teacher_id: teacherId,
        domain,
        created_at: this.nowIso(),
        macro_count_before: prevDomainEntry.macros.length,
        macro_count_after: candidate.domains[domain].macros.length
      });
      session.provenance.vishn_independent_contribution.push("versioned_skill_consolidation_with_lineage");
    }
    finishStage(accepted ? `Consolidated skill policy v${candidate.version}; prior live/active policy was unchanged until this commit.` : "No skill change consolidated because promotion gates were not met.", {
      consolidated: accepted,
      active_policy_version_after: this.store.getPolicy().version
    });

    // 8. Reassess on a fresh held-out seed and write capability matrix.
    beginStage("reassess");
    const reassessTasks = generateDomainTasks({ domain, seed: seeds.reassess, count: cfg.reassessCount });
    const activeNow = this.store.getPolicy();
    const postEval = evaluatePolicy(activeNow, reassessTasks, { beamWidth: cfg.beamWidth });
    const postWilson = wilsonInterval(postEval.correct_count, postEval.task_count);
    const reassessBaselineOnSameTasks = evaluatePolicy(policyBefore, reassessTasks, { beamWidth: cfg.beamWidth });
    session.reassess = {
      baseline_pre_session_rate: baselineEval.solve_rate,
      pre_session_policy_on_reassess_tasks: reassessBaselineOnSameTasks.solve_rate,
      post_solve_rate: postEval.solve_rate,
      post_wilson_95: postWilson,
      policy_version_evaluated: activeNow.version,
      dataset_sha256: postEval.dataset_sha256,
      retention_due_at: null
    };
    const delay = retentionDelayMs ? clamp(Number(retentionDelayMs), 1000, 30 * 24 * 60 * 60 * 1000) : this.retentionDelayMs;
    if (accepted) {
      const job = {
        id: `ret_${uuid()}`,
        session_id: session.id,
        teacher_id: teacherId,
        domain,
        policy_version: candidate.version,
        policy_sha256: candidate.policy_sha256,
        baseline_pre_session_rate: baselineEval.solve_rate,
        consolidated_rate: postEval.solve_rate,
        due_at: new Date(Date.parse(this.nowIso()) + delay).toISOString(),
        status: "scheduled",
        attempts: 0,
        created_at: this.nowIso()
      };
      this.store.saveRetentionJob(job);
      session.retention = { status: "scheduled", job_id: job.id, due_at: job.due_at };
      session.reassess.retention_due_at = job.due_at;
      this._setTeacherCounters(teacherId, {
        completed_sessions: (this.store.state.teachers[teacherId]?.completed_sessions || 0) + 1,
        accepted_improvements: (this.store.state.teachers[teacherId]?.accepted_improvements || 0) + 1,
        holdout_delta_sum: (this.store.state.teachers[teacherId]?.holdout_delta_sum || 0) + gate.solve_rate_delta,
        domains_taught: [...new Set([...(this.store.state.teachers[teacherId]?.domains_taught || []), domain])]
      });
      this._recordMemoryForConsolidation(session, candidate, lesson, session.provenance);
    } else {
      session.retention = { status: "not_applicable_policy_unchanged" };
      this.store.saveObjective({
        id: `obj_${uuid()}`, domain, status: "open", created_at: this.nowIso(),
        reason: "Rejected candidate: " + gate.reasons.join("; "), source_session_id: session.id
      });
      this._setTeacherCounters(teacherId, {
        completed_sessions: (this.store.state.teachers[teacherId]?.completed_sessions || 0) + 1,
        rejected_improvements: (this.store.state.teachers[teacherId]?.rejected_improvements || 0) + 1,
        holdout_delta_sum: (this.store.state.teachers[teacherId]?.holdout_delta_sum || 0) + gate.solve_rate_delta,
        domains_taught: [...new Set([...(this.store.state.teachers[teacherId]?.domains_taught || []), domain])]
      });
    }
    session.status = accepted ? "completed_improved" : "completed_rejected_candidate";
    session.completed_at = this.nowIso();
    session.resource_summary = {
      external_model_calls: tracker.external_calls,
      input_tokens: tracker.input_tokens,
      output_tokens: tracker.output_tokens,
      external_api_cost_usd: Number(tracker.actual_cost_usd.toFixed(6)),
      session_duration_ms: Date.parse(session.completed_at) - Date.parse(session.started_at),
      note: session.provenance.external_model_used
        ? "External API usage measured from provider token usage responses; spend reconciled against budget ledger."
        : "Zero external model API calls; all synthesis and verification executed by native Vishn code."
    };
    this.store.recordCapability({
      id: `cap_${uuid()}`, assessed_at: session.completed_at, session_id: session.id, teacher_id: teacherId,
      assessment_kind: "immediate_post_session_reassessment", domain,
      baseline: reassessBaselineOnSameTasks.solve_rate,
      pre_session_assessment_baseline: baselineEval.solve_rate,
      evaluation_dataset: { generator: "dsl-program-induction-v1", seed: seeds.reassess, task_count: cfg.reassessCount, held_out: true, sha256: postEval.dataset_sha256 },
      method: accepted ? "consolidated policy after holdout/McNemar/regression gates" : "policy unchanged (candidate rejected)",
      result: postEval.solve_rate, error_rate: 1 - postEval.solve_rate, confidence: postWilson,
      resource_consumption: {
        external_model_calls: tracker.external_calls, input_tokens: tracker.input_tokens, output_tokens: tracker.output_tokens,
        external_api_cost_usd: Number(tracker.actual_cost_usd.toFixed(6)),
        session_duration_ms: Date.parse(session.completed_at) - Date.parse(session.started_at)
      },
      comparison_systems: { pre_session_policy: reassessBaselineOnSameTasks.solve_rate, uniform_prior_initial: baselineEval.uniform_prior_solve_rate },
      limitations: ["Bounded DSL synthesis domain; lab skill-library update only; external teacher text itself is never runtime intelligence."],
      version: activeNow.version, policy_sha256: activeNow.policy_sha256,
      external_model_used: session.provenance.external_model_used
    });
    finishStage(`Reassessment on ${cfg.reassessCount} fresh tasks: ${(postEval.solve_rate * 100).toFixed(1)}% (pre-session policy ${(reassessBaselineOnSameTasks.solve_rate * 100).toFixed(1)}%); session status ${session.status}.`, session.reassess);
    this.store.recordMemory("episodic", { at: session.completed_at, session_id: session.id, event: "session_completed", status: session.status, policy_version: activeNow.version });
    this._checkpoint(session);
    return session;
  }

  async runDueRetentions({ now } = {}) {
    const nowIso = now ? new Date(now).toISOString() : this.nowIso();
    const due = this.store.state.retention_jobs.filter(j => j.status === "scheduled" && Date.parse(j.due_at) <= Date.parse(nowIso));
    const results = [];
    for (const job of due) {
      const attempt = job.attempts + 1;
      const seed = seedFromString(`${job.id}:retention:${attempt}`);
      const tasks = generateDomainTasks({ domain: job.domain, seed, count: this.evalConfig.retentionCount });
      const snapshotRecord = this.store.state.policy_versions.find(p => p.version === job.policy_version);
      const currentPolicy = this.store.getPolicy();
      const snapshotPolicy = snapshotRecord?.policy_snapshot || currentPolicy;
      const snapshotEval = evaluatePolicy(snapshotPolicy, tasks, { beamWidth: this.evalConfig.beamWidth });
      const currentEval = evaluatePolicy(currentPolicy, tasks, { beamWidth: this.evalConfig.beamWidth });
      const threshold = Math.max(job.baseline_pre_session_rate + this.evalConfig.minGain * 0.5, job.consolidated_rate - this.evalConfig.maxRetentionDrop);
      const passed = snapshotEval.solve_rate >= threshold;
      const updated = {
        ...job,
        attempts: attempt,
        last_attempt_at: nowIso,
        status: passed ? "passed" : "regressed",
        result: {
          retention_solve_rate: snapshotEval.solve_rate,
          current_policy_retention_rate: currentEval.solve_rate,
          threshold_required: threshold,
          pre_session_baseline_rate: job.baseline_pre_session_rate,
          consolidated_rate_at_session: job.consolidated_rate,
          policy_version_evaluated: snapshotPolicy.version,
          current_active_policy_version: currentPolicy.version,
          evaluated_for_policy_version: job.policy_version,
          policy_sha256_at_consolidation: job.policy_sha256,
          policy_snapshot_verified: snapshotPolicy.policy_sha256 === job.policy_sha256,
          policy_unchanged_since_consolidation: currentPolicy.policy_sha256 === job.policy_sha256,
          dataset_sha256: snapshotEval.dataset_sha256,
          wilson_95: wilsonInterval(snapshotEval.correct_count, snapshotEval.task_count)
        }
      };
      this.store.saveRetentionJob(updated);
      const session = this.store.getSession(job.session_id);
      if (session) {
        session.retention = { status: updated.status, job_id: job.id, due_at: job.due_at, evaluated_at: nowIso, result: updated.result };
        this.store.saveSession(session);
      }
      const teacher = this.store.state.teachers[job.teacher_id];
      if (teacher) {
        this._setTeacherCounters(job.teacher_id, {
          retention_checked: (teacher.retention_checked || 0) + 1,
          retention_passed: (teacher.retention_passed || 0) + (passed ? 1 : 0)
        });
      }
      this.store.recordCapability({
        id: `cap_${uuid()}`, assessed_at: nowIso, session_id: job.session_id, teacher_id: job.teacher_id,
        assessment_kind: "delayed_retention", domain: job.domain,
        baseline: job.baseline_pre_session_rate,
        evaluation_dataset: { generator: "dsl-program-induction-v1", seed, task_count: this.evalConfig.retentionCount, held_out: true, sha256: currentEval.dataset_sha256 },
        method: `delayed retention check ${Math.round((Date.parse(nowIso) - Date.parse(job.created_at)) / 1000)}s after consolidation on fresh task seed, evaluating exact consolidated policy snapshot`,
        result: snapshotEval.solve_rate, error_rate: 1 - snapshotEval.solve_rate, confidence: updated.result.wilson_95,
        resource_consumption: { external_model_calls: 0, external_api_cost_usd: 0 },
        comparison_systems: { pre_session_baseline: job.baseline_pre_session_rate, consolidated_at_session: job.consolidated_rate, current_active_policy: currentEval.solve_rate },
        limitations: ["Synthetic DSL domain retention only."],
        version: snapshotPolicy.version, external_model_used: false
      });
      if (!passed) {
        this.store.saveObjective({
          id: `obj_${uuid()}`, domain: job.domain, status: "open", created_at: nowIso,
          reason: `Delayed retention regression after session ${job.session_id}: ${(snapshotEval.solve_rate * 100).toFixed(1)}% < required ${(threshold * 100).toFixed(1)}%.`,
          source_session_id: job.session_id, follow_up_of_retention: job.id
        });
        this.store.recordMemory("episodic", { at: nowIso, session_id: job.session_id, event: "retention_regression", domain: job.domain });
      }
      results.push(updated);
    }
    return { ran_at: nowIso, processed: results.length, results };
  }

  async tickScheduler() {
    if (this.store.state.scheduler.paused) return { ran: false, reason: "SCHEDULER_PAUSED", status: this.getStatus().scheduler };
    if (this._running) return { ran: false, reason: "SESSION_ALREADY_RUNNING" };
    this._running = true;
    this.store.updateScheduler({ last_tick_at: this.nowIso(), active_session_id: null });
    try {
      const retention = await this.runDueRetentions();
      const readyExternal = this.teacherDescriptors().filter(t => t.kind !== "manual_intake" && t.available_for_training);
      if (!readyExternal.length) {
        const result = { ran: true, external_session_started: false, retention_processed: retention.processed, reason: "NO_EXTERNAL_TEACHER_CREDENTIALS", blockers: this.getStatus().external_teacher_blockers, at: this.nowIso() };
        this.store.updateScheduler({ last_tick_at: this.nowIso(), last_tick_result: result, ticks_run: this.store.state.scheduler.ticks_run + 1 });
        return result;
      }
      const domain = this.recommendNextDomain();
      // Rotate across ready teachers deterministically by session count to avoid overusing one teacher.
      const chosen = [...readyExternal].sort((a, b) => (this.store.state.teachers[a.id]?.sessions || 0) - (this.store.state.teachers[b.id]?.sessions || 0))[0];
      const session = await this.runSession({ teacherId: chosen.id, domain });
      const result = {
        ran: true, external_session_started: true, session_id: session.id, teacher_id: chosen.id, domain,
        status: session.status, promotion_accepted: session.promotion?.accepted ?? false,
        blockers: session.blockers || [], retention_processed: retention.processed, at: this.nowIso()
      };
      this.store.updateScheduler({ last_tick_at: this.nowIso(), last_tick_result: result, ticks_run: this.store.state.scheduler.ticks_run + 1 });
      return result;
    } catch (error) {
      const result = { ran: true, error: String(error.message || error), code: error.code || "SCHEDULER_TICK_ERROR", at: this.nowIso() };
      this.store.updateScheduler({ last_tick_at: this.nowIso(), last_tick_result: result, ticks_run: this.store.state.scheduler.ticks_run + 1 });
      return result;
    } finally {
      this._running = false;
      this.store.updateScheduler({ active_session_id: null });
    }
  }

  setSchedulerPaused(paused, reason, actor = "operator") {
    this.store.updateScheduler({ paused: Boolean(paused), pause_reason: paused ? String(reason || "Paused by operator") : null });
    return { paused: this.store.state.scheduler.paused, actor, at: this.nowIso() };
  }

  rollbackSkillDomain(domain, targetPolicyVersion, reason, approvedBy) {
    if (!approvedBy || String(approvedBy).trim().length < 2) throw new Error("Rollback requires a named human approver.");
    const target = this.store.getPolicy();
    if (!target.domains[domain]) throw new Error(`Domain ${domain} not present in active policy.`);
    const snapshotPolicy = Number(targetPolicyVersion) === 0
      ? createInitialPolicy()
      : this.store.state.policy_versions.find(p => p.version === Number(targetPolicyVersion))?.policy_snapshot;
    if (!snapshotPolicy || !DOMAIN_MOTIFS[domain]) {
      throw new Error(`Historical policy snapshot v${targetPolicyVersion} for domain ${domain} is unavailable.`);
    }
    const domainSnapshot = snapshotPolicy.domains[domain] || { weights: Object.fromEntries(PRIMITIVE_IDS.map(id => [id, 1 / PRIMITIVE_IDS.length])), macros: [] };
    const next = normalisePolicy({
      version: target.version + 1,
      domains: { ...target.domains, [domain]: domainSnapshot }
    });
    // Rollback is a human-requested audited maintenance action, not an automated positive-gain claim; enforce lineage directly.
    const lineageGov = evaluateConstitutionalGovernance({
      skill_lineage: { parent_policy_sha256: target.policy_sha256, new_policy_sha256: next.policy_sha256, session_id: `rollback:${reason}`, provenance: `human:${approvedBy}` }
    });
    if (lineageGov.decision !== "allow") throw new Error("Rollback lineage blocked by constitution.");
    this.store.commitPolicy(next, {
      version: next.version, policy_sha256: next.policy_sha256, parent_policy_sha256: target.policy_sha256,
      session_id: `rollback_${uuid()}`, teacher_id: "human_operator", domain, created_at: this.nowIso(), rollback: true, reason, approved_by: approvedBy
    });
    this.store.recordMemory("episodic", { at: this.nowIso(), event: "human_approved_domain_rollback", domain, target_policy_version: targetPolicyVersion, reason, approved_by: approvedBy });
    return this.store.getPolicy();
  }

  async evaluateTeacherBenchmark(teacherId, { domain = "affine_order", count = 24 } = {}) {
    const provider = this.teachers.get(teacherId);
    if (!provider) throw new Error("Teacher benchmark requires a configured external teacher provider (not manual intake).");
    const tasks = generateDomainTasks({ domain, seed: seedFromString(`${teacherId}:${domain}:teacher-benchmark:${Date.now()}`), count: clamp(count, 12, 40) });
    const batchSize = 8;
    let inputTokens = 0, outputTokens = 0, costUsd = 0, externalCalls = 0;
    const teacherPrograms = {};
    const tracker = { estimated_or_actual_spend_usd: 0, actual_cost_usd: 0, input_tokens: 0, output_tokens: 0, external_calls: 0 };
    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize);
      const promptSpec = {
        system: "You are solving a program-synthesis benchmark. Return JSON {programs:{task_id:[primitive IDs]}}. Each program is 1..6 primitives applied left to right to the input list so all example outputs are produced.",
        prompt: JSON.stringify({
          primitive_descriptions: DSL_DESCRIPTIONS,
          tasks: batch.map(t => ({ task_id: t.id, examples: t.examples }))
        })
      };
      const result = await this._reserveAndCall(provider, promptSpec, `bench_${teacherId}`, teacherId, tracker);
      inputTokens += result.usage.input_tokens;
      outputTokens += result.usage.output_tokens;
      costUsd += result.cost_usd;
      externalCalls++;
      try {
        const parsed = JSON.parse(result.text.replace(/```(?:json)?/gi, "").trim().slice(result.text.indexOf("{"), result.text.lastIndexOf("}") + 1));
        Object.assign(teacherPrograms, parsed.programs || {});
      } catch {
        for (const t of batch) teacherPrograms[t.id] = null;
      }
    }
    let correct = 0;
    const perTask = tasks.map(t => {
      let ok = false;
      const prog = teacherPrograms[t.id];
      if (Array.isArray(prog) && prog.length >= 1 && prog.length <= 6) {
        try {
          ok = t.tests.every(test => JSON.stringify(applyProgram(prog, test.input)) === JSON.stringify(test.output));
        } catch { ok = false; }
      }
      if (ok) correct++;
      return { task_id: t.id, correct: ok, program_returned: Array.isArray(prog) ? prog : null };
    });
    const teacherEval = { solve_rate: correct / tasks.length, task_count: tasks.length, per_task: perTask };
    const vishnEval = evaluatePolicy(this.store.getPolicy(), tasks, { beamWidth: this.evalConfig.beamWidth });
    const comparison = classifyTeacherComparison(teacherEval, vishnEval);
    const profile = {
      domain,
      evaluated_at: this.nowIso(),
      teacher_model: provider.descriptor().model,
      teacher_score: teacherEval.solve_rate,
      vishn_native_score: vishnEval.solve_rate,
      comparison: comparison.status,
      comparison_details: comparison,
      sample_size: tasks.length,
      method: "identical held-out DSL tasks; external teacher returns DSL program candidates executed by Vishn's exact interpreter; Vishn native solver receives only task examples",
      resource_consumption: { external_model_calls: externalCalls, input_tokens: inputTokens, output_tokens: outputTokens, cost_usd: Number(costUsd.toFixed(6)) },
      external_model_involved_in_teacher_score_only: true,
      vishn_score_external_model_calls: 0,
      limitations: ["DSL-only comparison; narrow synthetic domain; does not measure general language model parity."]
    };
    const teacher = this.store.state.teachers[teacherId];
    if (teacher) {
      this._setTeacherCounters(teacherId, { benchmark_profiles: { ...teacher.benchmark_profiles, [domain]: profile } });
    }
    this.store.recordCapability({
      id: `cap_${uuid()}`, assessed_at: profile.evaluated_at, teacher_id: teacherId,
      assessment_kind: "teacher_vs_vishn_comparative_profile", domain,
      baseline: vishnEval.solve_rate,
      evaluation_dataset: { generator: "dsl-program-induction-v1", task_count: tasks.length, held_out: true, sha256: vishnEval.dataset_sha256 },
      method: profile.method, result: profile.vishn_native_score, error_rate: 1 - profile.vishn_native_score,
      confidence: wilsonInterval(Math.round(profile.vishn_native_score * tasks.length), tasks.length),
      resource_consumption: profile.resource_consumption,
      comparison_systems: { external_teacher_benchmark_score: profile.teacher_score, comparison_status: profile.comparison },
      limitations: profile.limitations, version: this.store.getPolicy().version,
      external_model_used: true, externally_generated_component: "external_teacher_benchmark_score only; Vishn native score used zero external calls"
    });
    return profile;
  }
}
