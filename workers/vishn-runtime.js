/**
 * Sesha / Vishn persistent computational substrate — first deployed kernel.
 * Model-free bounded experiment runtime. Not a general-purpose AI model.
 */
const CYCLE_MS = 5 * 60 * 1000;
const EXPERIMENT_VERSION = "substrate-exp-001";
const json = (value, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store" } });

function seeded(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; return (state >>> 0) / 4294967296; };
}

export function runRepresentationExperiment({ nodeCount = 128, iterations = 512, seed = 17 } = {}) {
  const n = Math.max(8, Math.min(1024, Math.floor(nodeCount)));
  const runs = Math.max(32, Math.min(4096, Math.floor(iterations)));
  const random = seeded(seed);
  const adjacency = Array.from({ length: n }, () => []);
  const edges = [];
  for (let from = 0; from < n; from++) for (let k = 0; k < 4; k++) {
    const to = Math.floor(random() * n); adjacency[from].push(to); edges.push([from, to]);
  }
  const queries = Array.from({ length: runs }, () => Math.floor(random() * n));
  let scanVisits = 0, indexedVisits = 0, equivalent = true;
  const scanStart = performance.now();
  for (const node of queries) {
    const found = [];
    for (const [from, to] of edges) { scanVisits++; if (from === node) found.push(to); }
    if (found.length !== adjacency[node].length || found.some((value, index) => value !== adjacency[node][index])) equivalent = false;
  }
  const scanMs = performance.now() - scanStart;
  const indexStart = performance.now();
  for (const node of queries) { indexedVisits += adjacency[node].length; void adjacency[node]; }
  const indexedMs = performance.now() - indexStart;
  return {
    experiment: "representation-scaling", version: EXPERIMENT_VERSION,
    parameters: { node_count: n, edge_count: edges.length, queries: runs, seed },
    hypothesis: "An adjacency index reduces relation-lookup work compared with scanning a flat edge list.",
    evidence: {
      result_equivalent: equivalent, flat_scan_edge_visits: scanVisits, indexed_edge_visits: indexedVisits,
      operation_reduction: scanVisits === 0 ? 0 : 1 - indexedVisits / scanVisits,
      flat_scan_elapsed_ms: Number(scanMs.toFixed(4)), indexed_elapsed_ms: Number(indexedMs.toFixed(4))
    },
    verified: equivalent && indexedVisits < scanVisits,
    interpretation: "Operation counts are deterministic for this workload; elapsed times are diagnostic and hardware/runtime dependent."
  };
}

export function runTemporalPredictionExperiment({ length = 2400, seed = 29 } = {}) {
  const count = Math.max(300, Math.min(12000, Math.floor(length)));
  const random = seeded(seed);
  const sequence = [Math.floor(random() * 4), Math.floor(random() * 4)];
  for (let i = 2; i < count; i++) sequence.push((sequence[i - 2] * 2 + sequence[i - 1] + 1) % 4);
  const split = Math.floor(count * 0.7);
  const global = Array(4).fill(0), contextual = new Map();
  for (let i = 2; i < split; i++) {
    const next = sequence[i]; global[next]++;
    const key = sequence[i - 2] + ":" + sequence[i - 1];
    const counts = contextual.get(key) || Array(4).fill(0);
    counts[next]++; contextual.set(key, counts);
  }
  const argmax = values => values.reduce((best, value, index) => value > values[best] ? index : best, 0);
  let globalCorrect = 0, contextualCorrect = 0, covered = 0;
  for (let i = split; i < count; i++) {
    const truth = sequence[i];
    if (argmax(global) === truth) globalCorrect++;
    const counts = contextual.get(sequence[i - 2] + ":" + sequence[i - 1]);
    if (counts) { covered++; if (argmax(counts) === truth) contextualCorrect++; }
    else if (argmax(global) === truth) contextualCorrect++;
  }
  const tested = count - split, baseline = globalCorrect / tested, contextualAccuracy = contextualCorrect / tested;
  return {
    experiment: "temporal-context-prediction", version: EXPERIMENT_VERSION,
    parameters: { sequence_length: count, train_fraction: 0.7, alphabet_size: 4, seed },
    hypothesis: "A context-conditioned transition representation predicts this order-two synthetic process better than a global-frequency baseline.",
    evidence: {
      held_out_observations: tested, context_coverage: covered / tested,
      global_frequency_accuracy: Number(baseline.toFixed(6)),
      contextual_accuracy: Number(contextualAccuracy.toFixed(6)),
      accuracy_delta: Number((contextualAccuracy - baseline).toFixed(6))
    },
    verified: contextualAccuracy > baseline && covered === tested,
    interpretation: "This is a controlled synthetic prediction task, not evidence of general-world understanding or broad reasoning."
  };
}

export class VishnKernel {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const sql = ctx.storage.sql;
      sql.exec("CREATE TABLE IF NOT EXISTS research_cycles (id TEXT PRIMARY KEY, started_at TEXT NOT NULL, completed_at TEXT NOT NULL, status TEXT NOT NULL, experiment_count INTEGER NOT NULL, verified_count INTEGER NOT NULL, result_json TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_results (id TEXT PRIMARY KEY, cycle_id TEXT NOT NULL, experiment TEXT NOT NULL, version TEXT NOT NULL, verified INTEGER NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_hypotheses (id TEXT PRIMARY KEY, statement TEXT NOT NULL, status TEXT NOT NULL, evidence_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS runtime_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('schema_version', '1')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('runtime_name', 'Sesha')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('intelligence_owner', 'Vishn')");
      if (await ctx.storage.getAlarm() === null) await ctx.storage.setAlarm(Date.now() + 15000);
    });
  }

  async runCycle(trigger = "scheduled") {
    await this.ready;
    const startedAt = new Date().toISOString(), cycleId = crypto.randomUUID();
    const results = [
      runRepresentationExperiment({ nodeCount: 64 * (1 + (Date.now() % 4)), iterations: 384, seed: 17 }),
      runTemporalPredictionExperiment({ length: 2400, seed: 29 })
    ];
    const verified = results.filter(result => result.verified), sql = this.ctx.storage.sql;
    for (const result of results) {
      sql.exec("INSERT INTO research_results (id, cycle_id, experiment, version, verified, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        crypto.randomUUID(), cycleId, result.experiment, result.version, result.verified ? 1 : 0, JSON.stringify(result), startedAt);
      if (result.verified) sql.exec("INSERT INTO research_hypotheses (id, statement, status, evidence_json, created_at) VALUES (?, ?, ?, ?, ?)",
        crypto.randomUUID(), result.hypothesis, "supported_in_test_environment", JSON.stringify(result.evidence), startedAt);
    }
    const completedAt = new Date().toISOString();
    const summary = { trigger, experiment_version: EXPERIMENT_VERSION, experiments: results, verified_count: verified.length,
      production_code_changed: false, constitution_changed: false, next_cycle_ms: CYCLE_MS };
    sql.exec("INSERT INTO research_cycles (id, started_at, completed_at, status, experiment_count, verified_count, result_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
      cycleId, startedAt, completedAt, verified.length === results.length ? "completed" : "partially_verified",
      results.length, verified.length, JSON.stringify(summary));
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_cycle_at', ?)", completedAt);
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_cycle_id', ?)", cycleId);
    return { cycle_id: cycleId, started_at: startedAt, completed_at: completedAt, ...summary };
  }

  async alarm() {
    await this.runCycle("durable_alarm");
    await this.ctx.storage.setAlarm(Date.now() + CYCLE_MS);
  }

  async status() {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const cycles = sql.exec("SELECT COUNT(*) AS count FROM research_cycles").one().count;
    const experiments = sql.exec("SELECT COUNT(*) AS count FROM research_results").one().count;
    const verified = sql.exec("SELECT COUNT(*) AS count FROM research_results WHERE verified = 1").one().count;
    const latest = sql.exec("SELECT result_json FROM research_cycles ORDER BY completed_at DESC LIMIT 1").toArray()[0];
    const meta = Object.fromEntries(sql.exec("SELECT key, value FROM runtime_meta").toArray().map(row => [row.key, row.value]));
    return { runtime: "Sesha", intelligence_system: "Vishn", state: "persistent", research_loop: "scheduled",
      cycle_interval_seconds: CYCLE_MS / 1000, cycles_completed: cycles, experiments_executed: experiments,
      verified_experiments: verified, last_cycle_at: meta.last_cycle_at || null,
      latest_cycle: latest ? JSON.parse(latest.result_json) : null, model_dependency: "none",
      capability_boundary: "This substrate runs bounded computational experiments; it is not yet a general-purpose language or reasoning intelligence." };
  }

  async researchArchive(limit = 10) {
    await this.ready;
    const bounded = Math.max(1, Math.min(50, Number(limit) || 10));
    return this.ctx.storage.sql.exec("SELECT id, cycle_id, experiment, version, verified, result_json, created_at FROM research_results ORDER BY created_at DESC LIMIT ?", bounded)
      .toArray().map(row => ({ ...row, verified: Boolean(row.verified), result: JSON.parse(row.result_json) }));
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), stub = env.KERNEL.getByName("vishn-primary");
    if (request.method !== "GET") return json({ error: "Read-only status surface." }, 405);
    if (url.pathname === "/health") return json({ ok: true, service: "sesha-vishn-runtime" });
    if (url.pathname === "/status") return json(await stub.status());
    if (url.pathname === "/research/latest") return json({ experiments: await stub.researchArchive(10) });
    return json({ error: "Not found." }, 404);
  }
};
