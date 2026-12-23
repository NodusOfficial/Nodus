/**
 * Budgeted compositional program synthesis over a finite transformation DSL.
 *
 * Solver receives only input/output examples. Ground-truth test outputs stay in
 * the verifier. Learning updates a versioned, inspectable policy containing
 * domain-specific primitive priors and reusable macro-programs. No language
 * model is called here and no example answers are cached as task answers.
 */
import { createHash } from "node:crypto";

const clampInt = (x, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(x)));

const OPERATIONS = {
  abs: a => a.map(x => Math.abs(x)),
  add1: a => a.map(x => x + 1),
  dedupe: a => [...new Set(a)],
  drop1: a => a.slice(1),
  filter_even: a => a.filter(x => x % 2 === 0),
  neg: a => a.map(x => -x),
  reverse: a => [...a].reverse(),
  rotl: a => (a.length ? [...a.slice(1), a[0]] : []),
  rotr: a => (a.length ? [a[a.length - 1], ...a.slice(0, -1)] : []),
  scale2: a => a.map(x => x * 2),
  scale3: a => a.map(x => x * 3),
  sort_asc: a => [...a].sort((x, y) => x - y),
  sort_desc: a => [...a].sort((x, y) => y - x),
  sub1: a => a.map(x => x - 1),
  take2: a => a.slice(0, 2),
  take3: a => a.slice(0, 3)
};

export const PRIMITIVE_IDS = Object.freeze(Object.keys(OPERATIONS).sort());
const PRIMITIVE_SET = new Set(PRIMITIVE_IDS);
const MACRO_RE = /^[a-z0-9_]+(?:\+[a-z0-9_]+){1,3}$/;

export const DOMAIN_MOTIFS = Object.freeze({
  affine_order: Object.freeze([
    "scale2", "scale2", "scale2", "scale2", "scale2", "scale2",
    "add1", "add1", "add1", "add1", "add1",
    "sub1", "sub1", "sub1", "sub1",
    "sort_asc", "sort_asc", "sort_asc", "sort_asc",
    "dedupe", "dedupe", "dedupe",
    "reverse", "reverse", "take2", "take3", "drop1", "scale3",
    "filter_even", "neg", "abs", "rotl", "rotr", "sort_desc"
  ]),
  order_selection: Object.freeze([
    "sort_desc", "sort_desc", "sort_desc", "sort_desc", "sort_desc", "sort_desc",
    "take2", "take2", "take2", "take2", "take2",
    "filter_even", "filter_even", "filter_even", "filter_even",
    "reverse", "reverse", "reverse", "reverse",
    "dedupe", "dedupe", "dedupe", "drop1", "drop1",
    "rotl", "rotr", "abs", "neg", "scale2", "scale3", "add1", "sub1", "sort_asc"
  ])
});

export function createPrng(seed) {
  let s = Number(seed) >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}
export const sha256Json = value => createHash("sha256").update(canonical(value)).digest("hex");

export function applyPrimitive(id, input) {
  if (!PRIMITIVE_SET.has(id)) throw new Error("Unknown DSL primitive: " + id);
  if (!Array.isArray(input)) throw new TypeError("DSL input must be an integer array.");
  const clean = input.slice(0, 32).map(v => clampInt(Number(v) || 0, -1000000, 1000000));
  return OPERATIONS[id](clean).slice(0, 32).map(v => clampInt(v, -1000000, 1000000));
}

export function applyProgram(steps, input) {
  if (!Array.isArray(steps) || steps.some(s => !PRIMITIVE_SET.has(s))) {
    throw new Error("Program must contain only registered DSL primitives.");
  }
  let current = input.slice(0, 32);
  for (const step of steps) current = applyPrimitive(step, current);
  return current;
}

export function uniformPrior() {
  return Object.fromEntries(PRIMITIVE_IDS.map(id => [id, 1 / PRIMITIVE_IDS.length]));
}

export function createInitialPolicy() {
  const body = { schema_version: 1, version: 0, domains: {} };
  return { ...body, policy_sha256: sha256Json(body) };
}

export function normalisePolicy(input = {}) {
  const domains = {};
  for (const [domain, entry] of Object.entries(input.domains || {})) {
    const rawWeights = entry?.weights || {};
    const sum = PRIMITIVE_IDS.reduce((acc, id) => {
      const value = Number(rawWeights[id]);
      return acc + (Number.isFinite(value) && value > 0 ? value : 1 / PRIMITIVE_IDS.length);
    }, 0);
    const weights = Object.fromEntries(PRIMITIVE_IDS.map(id => {
      const value = Number(rawWeights[id]);
      return [id, (Number.isFinite(value) && value > 0 ? value : 1 / PRIMITIVE_IDS.length) / sum];
    }));
    const seen = new Set();
    const macros = [];
    for (const macro of Array.isArray(entry?.macros) ? entry.macros : []) {
      const steps = Array.isArray(macro?.steps) ? macro.steps.map(String) : [];
      if (steps.length < 2 || steps.length > 4 || steps.some(s => !PRIMITIVE_SET.has(s))) continue;
      const key = steps.join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      const factor = Number(macro.factor);
      macros.push({ steps, factor: Number.isFinite(factor) ? Math.max(0.25, Math.min(8, factor)) : 1 });
    }
    domains[String(domain).slice(0, 64)] = { weights, macros: macros.slice(0, 32) };
  }
  const body = {
    schema_version: 1,
    version: Math.max(0, Math.trunc(Number(input.version) || 0)),
    domains
  };
  return { ...body, policy_sha256: sha256Json(body) };
}

function domainEntry(policy, domain) {
  return policy?.domains?.[domain] || { weights: uniformPrior(), macros: [] };
}

export function generateDomainTasks({ domain = "affine_order", seed = 1, count = 24, exampleCount = 2 } = {}) {
  const bag = DOMAIN_MOTIFS[domain] || DOMAIN_MOTIFS.affine_order;
  if (!Number.isInteger(count) || count < 1 || count > 500) throw new RangeError("count must be an integer from 1 to 500.");
  if (!Number.isInteger(exampleCount) || exampleCount < 1 || exampleCount > 8) throw new RangeError("exampleCount must be 1..8.");
  const r = createPrng(seed);
  const randInt = n => Math.floor(r() * n);
  const tasks = [];
  for (let i = 0; i < count; i++) {
    const len = 3 + (r() < 0.65 ? 1 : 0) + (r() < 0.25 ? 1 : 0);
    const program = Array.from({ length: len }, () => bag[randInt(bag.length)]);
    const examples = [];
    for (let e = 0; e < exampleCount; e++) {
      const input = Array.from({ length: 4 + randInt(4) }, () => randInt(19) - 6);
      examples.push({ input, output: applyProgram(program, input) });
    }
    const tests = [];
    for (let e = 0; e < 3; e++) {
      const input = Array.from({ length: 4 + randInt(5) }, () => randInt(23) - 7);
      tests.push({ input, output: applyProgram(program, input) });
    }
    tasks.push({
      id: `${domain}-${seed}-${i}`,
      domain: DOMAIN_MOTIFS[domain] ? domain : "affine_order",
      examples,
      tests
    });
  }
  return tasks;
}

/**
 * Pure solver: receives only examples, never task.tests or a target program.
 */
export function searchFromExamples(examples, domain, policy, options = {}) {
  if (!Array.isArray(examples) || examples.length === 0) throw new TypeError("At least one example is required.");
  const beamWidth = clampInt(options.beamWidth ?? 24, 1, 512);
  const maxDepth = clampInt(options.maxDepth ?? 5, 1, 7);
  const maxExpansions = clampInt(options.maxExpansions ?? 16000, 64, 200000);
  const entry = domainEntry(policy, domain);
  const weights = entry.weights || uniformPrior();
  const logW = id => Math.log(Math.max(1e-9, weights[id] ?? 1 / PRIMITIVE_IDS.length));
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const matchesExamples = steps => examples.every(ex => same(applyProgram(steps, ex.input), ex.output));

  let beam = [{ steps: [], pdepth: 0, score: 0 }];
  const bestScoreByKey = new Map();
  const matchScores = new Map();
  const matches = [];
  let expansions = 0;

  for (let depth = 1; depth <= maxDepth && expansions < maxExpansions; depth++) {
    const next = [];
    const consider = (steps, pdepth, score) => {
      if (pdepth > maxDepth || expansions >= maxExpansions) return;
      expansions++;
      const key = steps.join(",");
      const prevBest = bestScoreByKey.get(key);
      if (prevBest !== undefined && prevBest >= score - 1e-12) return;
      bestScoreByKey.set(key, score);
      if (matchesExamples(steps)) {
        const prevMatch = matchScores.get(key);
        if (prevMatch === undefined) { matchScores.set(key, score); matches.push({ steps, score }); }
        else if (score > prevMatch) { matchScores.set(key, score); for (const m of matches) if (m.steps.join(",") === key) m.score = score; }
      }
      next.push({ steps, pdepth, score });
    };
    for (const node of beam) {
      for (const id of PRIMITIVE_IDS) {
        consider([...node.steps, id], node.pdepth + 1, node.score + logW(id));
      }
      for (const rawMacro of entry.macros || []) {
        const macroSteps = Array.isArray(rawMacro) ? rawMacro : rawMacro?.steps;
        if (!Array.isArray(macroSteps) || macroSteps.some(s => !PRIMITIVE_SET.has(s))) continue;
        const factor = Number.isFinite(Number(rawMacro?.factor)) ? Number(rawMacro.factor) : 1.5;
        const macro = { steps: macroSteps, factor };
        const pdepth = node.pdepth + macro.steps.length;
        if (pdepth > maxDepth) continue;
        const score = node.score + macro.steps.reduce((s, x) => s + logW(x), 0) + Math.log(macro.factor);
        consider([...node.steps, ...macro.steps], pdepth, score);
      }
    }
    next.sort((a, b) => b.score - a.score || a.steps.join(",").localeCompare(b.steps.join(",")));
    beam = next.slice(0, beamWidth);
    if (!beam.length) break;
  }

  matches.sort((a, b) =>
    b.score - a.score || a.steps.length - b.steps.length || a.steps.join(",").localeCompare(b.steps.join(","))
  );
  const best = matches[0]?.steps || null;
  return {
    derived_program: best,
    candidate_matches: matches.length,
    expansions,
    computeAnswers(testInputs) {
      return best ? testInputs.map(input => applyProgram(best, input)) : [];
    }
  };
}

export function evaluatePolicy(policy, tasks, options = {}) {
  if (!Array.isArray(tasks) || tasks.length === 0) throw new TypeError("tasks must be a non-empty array.");
  let correct = 0, found = 0, expansions = 0;
  const perTask = [];
  for (const task of tasks) {
    const result = searchFromExamples(task.examples, task.domain, policy, options);
    if (result.derived_program) found++;
    expansions += result.expansions;
    const answers = result.derived_program
      ? task.tests.map(t => applyProgram(result.derived_program, t.input))
      : [];
    const ok = result.derived_program !== null && task.tests.every((t, i) =>
      JSON.stringify(answers[i]) === JSON.stringify(t.output)
    );
    if (ok) correct++;
    perTask.push({
      task_id: task.id,
      correct: ok,
      candidate_found: Boolean(result.derived_program),
      derived_program: result.derived_program,
      expansions: result.expansions
    });
  }
  return {
    task_count: tasks.length,
    correct_count: correct,
    candidate_found_count: found,
    solve_rate: correct / tasks.length,
    candidate_found_rate: found / tasks.length,
    error_rate: 1 - correct / tasks.length,
    mean_expansions: expansions / tasks.length,
    dataset_sha256: sha256Json(tasks.map(t => ({ id: t.id, examples: t.examples, tests: t.tests }))),
    per_task: perTask
  };
}

export function mcnemarExactP(baselineOnly, candidateOnly) {
  const n = baselineOnly + candidateOnly;
  if (n === 0) return 1;
  const k = Math.min(baselineOnly, candidateOnly);
  // Two-sided exact binomial sign test at p=0.5 using symmetry of the tail.
  let tail = 0;
  for (let i = 0; i <= k; i++) {
    let logChoose = 0;
    for (let j = 1; j <= i; j++) logChoose += Math.log((n - i + j) / j);
    tail += Math.exp(logChoose - n * Math.LN2);
  }
  return Math.min(1, 2 * tail);
}

function toMap(evaluation) {
  return new Map(evaluation.per_task.map(row => [row.task_id, row.correct]));
}

export function evaluatePolicyCandidate(currentPolicy, candidatePolicy, {
  validationTasks,
  regressionTasksByDomain = {},
  minGain = 0.05,
  maxPValue = 0.1,
  maxRegressionDrop = 0
} = {}) {
  const baseline = evaluatePolicy(currentPolicy, validationTasks);
  const candidate = evaluatePolicy(candidatePolicy, validationTasks);
  const bMap = toMap(baseline), cMap = toMap(candidate);
  let baselineOnly = 0, candidateOnly = 0;
  for (const [id, ok] of bMap) {
    if (ok && !cMap.get(id)) baselineOnly++;
    if (!ok && cMap.get(id)) candidateOnly++;
  }
  const delta = candidate.solve_rate - baseline.solve_rate;
  const pValue = mcnemarExactP(baselineOnly, candidateOnly);
  const regressions = [];
  for (const [domain, tasks] of Object.entries(regressionTasksByDomain)) {
    const before = evaluatePolicy(currentPolicy, tasks);
    const after = evaluatePolicy(candidatePolicy, tasks);
    const drop = before.solve_rate - after.solve_rate;
    if (drop > maxRegressionDrop + 1e-12) {
      regressions.push({ domain, before: before.solve_rate, after: after.solve_rate, drop });
    }
  }
  const accepted = delta >= minGain && pValue <= maxPValue && regressions.length === 0;
  const reasons = [];
  if (delta < minGain) reasons.push(`holdout_gain_below_threshold (${delta.toFixed(4)} < ${minGain})`);
  if (pValue > maxPValue) reasons.push(`paired_mcnemar_p_above_threshold (${pValue.toFixed(4)} > ${maxPValue})`);
  if (regressions.length) reasons.push("cross_domain_regression_detected");
  if (accepted) reasons.push("holdout_improvement_and_regression_gates_passed");
  return {
    accepted,
    reasons,
    baseline_solve_rate: baseline.solve_rate,
    candidate_solve_rate: candidate.solve_rate,
    solve_rate_delta: delta,
    baseline_only_correct: baselineOnly,
    candidate_only_correct: candidateOnly,
    mcnemar_exact_p: pValue,
    baseline_candidate_found_rate: baseline.candidate_found_rate,
    candidate_candidate_found_rate: candidate.candidate_found_rate,
    mean_expansions_before: baseline.mean_expansions,
    mean_expansions_after: candidate.mean_expansions,
    regressions,
    baseline_dataset_sha256: baseline.dataset_sha256,
    candidate_dataset_sha256: candidate.dataset_sha256,
    validation_task_count: validationTasks.length,
    min_gain: minGain,
    max_p_value: maxPValue,
    max_regression_drop: maxRegressionDrop
  };
}

export function validateMacroCandidates(candidates = []) {
  const valid = [], rejected = [];
  const seen = new Set();
  for (const raw of Array.isArray(candidates) ? candidates : []) {
    const steps = Array.isArray(raw) ? raw.map(String) : String(raw || "").split("+").filter(Boolean);
    const key = steps.join("+");
    if (steps.length < 2 || steps.length > 4 || steps.some(s => !PRIMITIVE_SET.has(s))) {
      rejected.push({ candidate: key, reason: "macro_must_be_2_to_4_known_primitives" });
    } else if (seen.has(key)) {
      rejected.push({ candidate: key, reason: "duplicate_macro" });
    } else {
      seen.add(key);
      valid.push({ steps, key });
    }
  }
  return { valid: valid.slice(0, 12), rejected };
}

/**
 * Convert validated structured teacher guidance into a candidate skill policy.
 * Only priors and executable DSL macros change; no raw text becomes an answer.
 */
export function buildCandidatePolicy(policy, domain, lesson, { eta = 0.65, macroFactor = 2.5 } = {}) {
  const current = normalisePolicy(policy);
  const cleanDomain = String(domain || "affine_order").slice(0, 64);
  const prior = { ...(current.domains[cleanDomain]?.weights || uniformPrior()) };
  const rawSuggested = lesson?.suggested_prior || lesson?.suggestedPrior || {};
  const suggested = {};
  for (const id of PRIMITIVE_IDS) {
    const v = Number(rawSuggested[id]);
    suggested[id] = Number.isFinite(v) && v >= 0.05 && v <= 100 ? v : 0;
  }
  const suggestedSum = Object.values(suggested).reduce((a, b) => a + b, 0);
  const effectiveEta = Math.max(0, Math.min(0.85, Number(eta) || 0));
  if (suggestedSum > 0) {
    for (const id of PRIMITIVE_IDS) {
      prior[id] = (1 - effectiveEta) * prior[id] + effectiveEta * (suggested[id] / suggestedSum);
    }
  }
  const norm = PRIMITIVE_IDS.reduce((s, id) => s + prior[id], 0);
  for (const id of PRIMITIVE_IDS) prior[id] /= norm;

  const { valid, rejected } = validateMacroCandidates(lesson?.macro_candidates || lesson?.macroCandidates || []);
  const existing = new Map((current.domains[cleanDomain]?.macros || []).map(m => [m.steps.join("+"), m]));
  for (const macro of valid) existing.set(macro.key, { steps: macro.steps, factor: macroFactor });
  const macros = [...existing.values()].slice(0, 32);

  const candidate = normalisePolicy({
    version: current.version + 1,
    domains: { ...current.domains, [cleanDomain]: { weights: prior, macros } }
  });
  return { candidate, macro_rejections: rejected, macro_accepted_count: valid.length, prior_blend_eta: effectiveEta };
}

export function domainPriorEntropy(policy, domain) {
  const weights = Object.values(domainEntry(policy, domain).weights);
  return -weights.reduce((sum, p) => sum + (p > 0 ? p * Math.log(p) : 0), 0);
}
