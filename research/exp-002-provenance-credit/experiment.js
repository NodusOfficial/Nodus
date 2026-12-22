/**
 * EXP-002: provenance-preserving delayed credit assignment.
 * Synthetic, seeded experiment. No external data or business actions.
 */
const ACTIONS = Object.freeze(["A", "B", "C"]);
const CONTEXTS = Object.freeze(["receivables", "renewals", "delivery"]);

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}
function key(context, action) { return context + "::" + action; }
function createState() {
  return { alpha: 1, beta: 1, count: 0 };
}
function mean(s) { return s.alpha / (s.alpha + s.beta); }

class Learner {
  constructor(contextual) {
    this.contextual = contextual;
    this.states = new Map();
    this.pending = new Map();
    this.rejected = 0;
    this.verified = 0;
  }
  state(context, action) {
    const k = key(this.contextual ? context : "*", action);
    if (!this.states.has(k)) this.states.set(k, createState());
    return this.states.get(k);
  }
  choose(context, random) {
    let best = [], high = -Infinity;
    for (const action of ACTIONS) {
      const score = mean(this.state(context, action));
      if (score > high + 1e-12) { high = score; best = [action]; }
      else if (Math.abs(score - high) <= 1e-12) best.push(action);
    }
    return best[Math.floor(random() * best.length)];
  }
  decide(record) {
    if (!record || !record.decisionId || !record.sourceId || !CONTEXTS.includes(record.context) || !ACTIONS.includes(record.action)) {
      throw new Error("Invalid decision lineage");
    }
    if (this.pending.has(record.decisionId)) throw new Error("Duplicate decision identifier");
    this.pending.set(record.decisionId, { context: record.context, action: record.action, sourceId: record.sourceId });
  }
  observe(outcome) {
    const original = outcome && this.pending.get(outcome.decisionId);
    if (!original || outcome.verified !== true || outcome.sourceId !== original.sourceId ||
        !Number.isInteger(outcome.reward) || (outcome.reward !== 0 && outcome.reward !== 1)) {
      this.rejected++;
      return false;
    }
    this.pending.delete(outcome.decisionId);
    const s = this.state(original.context, original.action);
    if (outcome.reward) s.alpha++; else s.beta++;
    s.count++;
    this.verified++;
    return true;
  }
}

function bestAction(context, drifted) {
  const map = drifted
    ? { receivables: "B", renewals: "C", delivery: "A" }
    : { receivables: "A", renewals: "B", delivery: "C" };
  return map[context];
}
function rewardFor(context, action, drifted, random) {
  const success = action === bestAction(context, drifted) ? 0.82 : 0.22;
  return random() < success ? 1 : 0;
}
function runPolicy({ seed, trainSteps, holdoutSteps, maxDelay, mode }) {
  const random = rng(seed);
  const learner = mode === "fixed" ? null : new Learner(mode === "contextual");
  const queue = [];
  let rewardTotal = 0, decisions = 0, feedback = 0;
  const total = trainSteps + holdoutSteps;
  for (let t = 0; t < total; t++) {
    const drifted = t >= Math.floor(trainSteps * 0.65);
    const context = CONTEXTS[Math.floor(random() * CONTEXTS.length)];
    const action = mode === "fixed" ? "A" : learner.choose(context, random);
    const reward = rewardFor(context, action, drifted, random);
    const decisionId = mode + "-" + seed + "-" + t;
    const sourceId = "sim-source-" + decisionId;
    if (learner) learner.decide({ decisionId, context, action, sourceId });
    queue.push({ due: t + 1 + Math.floor(random() * (maxDelay + 1)), decisionId, sourceId, reward });
    if (t >= trainSteps) { rewardTotal += reward; decisions++; }
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i].due <= t) {
        if (learner && t < trainSteps && learner.observe({ ...queue[i], verified: true })) feedback++;
        queue.splice(i, 1);
      }
    }
  }
  return {
    mode, seed, heldoutReward: decisions ? rewardTotal / decisions : 0,
    decisions, verifiedFeedback: feedback, rejectedFeedback: learner?.rejected ?? 0
  };
}
export function runExperiment(options = {}) {
  const seeds = options.seeds ?? 30;
  const trainSteps = options.trainSteps ?? 3000;
  const holdoutSteps = options.holdoutSteps ?? 1000;
  const maxDelay = options.maxDelay ?? 25;
  for (const [name, value] of Object.entries({ seeds, trainSteps, holdoutSteps, maxDelay })) {
    if (!Number.isInteger(value) || value < (name === "maxDelay" ? 0 : 1)) throw new Error("Invalid " + name);
  }
  const rows = [];
  for (let seed = 1; seed <= seeds; seed++) {
    for (const mode of ["fixed", "pooled", "contextual"]) {
      rows.push(runPolicy({ seed, trainSteps, holdoutSteps, maxDelay, mode }));
    }
  }
  const summary = Object.fromEntries(["fixed", "pooled", "contextual"].map(mode => {
    const selected = rows.filter(row => row.mode === mode);
    return [mode, {
      meanHeldoutReward: selected.reduce((sum, row) => sum + row.heldoutReward, 0) / selected.length,
      meanVerifiedFeedback: selected.reduce((sum, row) => sum + row.verifiedFeedback, 0) / selected.length
    }];
  }));
  return { protocol: "EXP-002-v1", options: { seeds, trainSteps, holdoutSteps, maxDelay }, summary, rows };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const result = runExperiment({
    seeds: Number(process.env.SEEDS ?? 30),
    trainSteps: Number(process.env.TRAIN_STEPS ?? 3000),
    holdoutSteps: Number(process.env.HOLDOUT_STEPS ?? 1000),
    maxDelay: Number(process.env.MAX_DELAY ?? 25)
  });
  console.log(JSON.stringify(result, null, 2));
}
