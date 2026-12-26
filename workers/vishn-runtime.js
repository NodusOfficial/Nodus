import { DurableObject } from "cloudflare:workers";
import {
  runRepresentationExperiment,
  runTemporalPredictionExperiment,
  runCausalInterventionExperiment,
  runMemoryRetrievalExperiment,
  deriveCycleSeeds
} from "../engine/substrate-experiments.js";
import { buildResearchGapReport } from "../engine/research-planner.js";
import { runAutonomousResearchCycle } from "../engine/autonomous-research.js";
import { createCrossrefSearch, persistAutonomousResearchRecord, readAutonomousResearchSources, getAutonomousResearchSummary } from "../engine/literature-retrieval.js";
import { isHourlyBoundary } from "../engine/schedule-policy.js";
import { runAutonomousCycle } from "../engine/autonomous-kernel.js";

/**
 * Vishn persistent research substrate.
 * Model-free, bounded synthetic experiment execution with durable evidence and gap tracking.
 * It is not a teacher pool, a trained language model, or a general-purpose AI model.
 */
const CYCLE_MS = 60 * 60 * 1000;
const EXPERIMENT_VERSION = "substrate-exp-004";
const CORS_HEADERS = {
  "access-control-allow-origin": "https://vishn.pages.dev",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-max-age": "86400",
  "vary": "Origin"
};
const json = (value, status = 200) => Response.json(value, {
  status,
  headers: { "cache-control": "no-store", ...CORS_HEADERS }
});

export class VishnKernel extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx; this.env = env;
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const sql = ctx.storage.sql;
      sql.exec("CREATE TABLE IF NOT EXISTS research_cycles (id TEXT PRIMARY KEY, started_at TEXT NOT NULL, completed_at TEXT NOT NULL, status TEXT NOT NULL, experiment_count INTEGER NOT NULL, verified_count INTEGER NOT NULL, result_json TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_results (id TEXT PRIMARY KEY, cycle_id TEXT NOT NULL, experiment TEXT NOT NULL, version TEXT NOT NULL, verified INTEGER NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_hypotheses (id TEXT PRIMARY KEY, statement TEXT NOT NULL, status TEXT NOT NULL, evidence_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS autonomous_research_cycles (cycle_id TEXT PRIMARY KEY, generated_at TEXT NOT NULL, status TEXT NOT NULL, gaps_discovered INTEGER NOT NULL, sources_retrieved INTEGER NOT NULL, record_json TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_sources (source_id TEXT PRIMARY KEY, cycle_id TEXT NOT NULL, gap_id TEXT NOT NULL, title TEXT NOT NULL, doi TEXT NOT NULL, url TEXT NOT NULL, retrieved_at TEXT NOT NULL, epistemic_status TEXT NOT NULL, metadata_json TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS runtime_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('schema_version', '3')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('research_cycle_number', '0')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('runtime_name', 'Vishn Research Runtime')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('intelligence_owner', 'Vishn')");
    });
  }

  async nextCycleNumber() {
    const sql = this.ctx.storage.sql;
    sql.exec("UPDATE runtime_meta SET value = CAST(value AS INTEGER) + 1 WHERE key = 'research_cycle_number'");
    return Number(sql.exec("SELECT value FROM runtime_meta WHERE key = 'research_cycle_number'").one().value);
  }

  async researchGapReport() {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const rows = sql.exec(
      "SELECT experiment, verified, created_at FROM research_results ORDER BY created_at DESC LIMIT 200"
    ).toArray().map(row => ({ ...row, verified: Boolean(row.verified) }));
    const report = buildResearchGapReport({ results: rows });
    const literature = getAutonomousResearchSummary(sql);
    const domains = report.domains.map(domain => {
      if (domain.id !== "external-evidence" || literature.sources_retrieved < 1) return domain;
      return Object.freeze({
        ...domain,
        status: "partial",
        blocker: "Crossref metadata is retrieved and lexically filtered; source relevance, full-text claims and provenance remain unverified.",
        evidence_scope: "Retrieved bibliographic metadata only; no full-text review or claim verification."
      });
    });
    const gaps = domains.filter(domain => domain.status !== "evidence_recorded");
    return Object.freeze({
      ...report,
      domains,
      open_gap_count: gaps.length,
      executable_gap_count: gaps.filter(domain => domain.executable).length,
      blocked_gap_count: gaps.filter(domain => !domain.executable).length,
      highest_priority_gap: [...gaps].sort((a, b) => b.priority - a.priority)[0]?.id || null
    });
  }

  async runLiteratureCycle(cycleNumber, nowIso) {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const previous = sql.exec("SELECT value FROM runtime_meta WHERE key = 'last_literature_cycle_at'").toArray()[0]?.value || null;
    const previousVersion = sql.exec("SELECT value FROM runtime_meta WHERE key = 'literature_query_version'").toArray()[0]?.value || null;
    const queryVersion = "lexical-overlap-v1";
    if (previous && previousVersion === queryVersion && Date.parse(nowIso) - Date.parse(previous) < 24 * 60 * 60 * 1000) {
      return { status: "not_due", sources_retrieved: 0, last_run_at: previous };
    }
    const openQuestions = [
      { id: "external-evidence", question: "AI research citation provenance evidence verification benchmark", severity: "high" },
      { id: "memory-retrieval", question: "AI agent memory provenance temporal retrieval evaluation", severity: "high" }
    ];
    try {
      const record = await runAutonomousResearchCycle({
        cycle_id: "literature-" + cycleNumber, now: nowIso,
        max_gaps: 2, max_sources_per_gap: 3, open_questions: openQuestions
      }, {
        searchSources: createCrossrefSearch({ timeoutMs: 8000 }),
        persist: async value => {
          const status = value.failures.length ? "partially_completed" : value.sources_retrieved ? "retrieval_completed" : "no_relevant_sources";
          persistAutonomousResearchRecord(sql, { ...value, status });
          sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_literature_cycle_at', ?)", nowIso);
          sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('literature_query_version', ?)", queryVersion);
        }
      });
      return { status: record.failures.length ? "partially_completed" : record.sources_retrieved ? "retrieval_completed" : "no_relevant_sources", cycle_id: record.cycle_id, gaps_discovered: record.gaps_discovered, sources_retrieved: record.sources_retrieved, failures: record.failures, source_status: "retrieved_unverified", relevance_filter: "lexical_overlap_v1" };
    } catch (error) {
      return { status: "failed", sources_retrieved: 0, error: String(error?.message || error).slice(0, 300) };
    }
  }

  async literatureArchive(limit = 20) {
    await this.ready;
    const sql = this.ctx.storage.sql;
    return { summary: getAutonomousResearchSummary(sql), sources: readAutonomousResearchSources(sql, limit) };
  }

  async runCycle(trigger = "scheduled") {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const lockKey = "active_research_cycle";
    const now = Date.now();
    const current = sql.exec("SELECT value FROM runtime_meta WHERE key = ?", lockKey).toArray()[0]?.value;
    const lockTime = current ? Date.parse(current) : NaN;
    // Durable Objects may receive overlapping cron/manual invocations. Claim the
    // lock synchronously before the first network await; stale locks expire after
    // 30 minutes. A prior invocation can only release the lock it actually owns.
    if (Number.isFinite(lockTime) && now - lockTime < 30 * 60 * 1000) {
      return { status: "already_running", active_since: current, cycle_started: false };
    }
    const lockValue = new Date(now).toISOString();
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES (?, ?)", lockKey, lockValue);
    try {
      return await this.executeCycle(trigger);
    } finally {
      sql.exec("DELETE FROM runtime_meta WHERE key = ? AND value = ?", lockKey, lockValue);
    }
  }

  async executeCycle(trigger = "scheduled") {
    await this.ready;
    const startedAt = new Date().toISOString(), cycleId = crypto.randomUUID();
    const cycleNumber = await this.nextCycleNumber();
    const seeds = deriveCycleSeeds(cycleNumber);
    const results = [
      runRepresentationExperiment({ nodeCount: 256, iterations: 768, seed: seeds.representation }),
      runTemporalPredictionExperiment({ length: 4800, seed: seeds.temporal }),
      runCausalInterventionExperiment({ samples: 12000, seed: seeds.causal }),
      runMemoryRetrievalExperiment({ queries: 128, seed: seeds.memory })
    ];
    const verified = results.filter(result => result.verified), sql = this.ctx.storage.sql;
    for (const result of results) {
      sql.exec("INSERT INTO research_results (id, cycle_id, experiment, version, verified, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        crypto.randomUUID(), cycleId, result.experiment, result.version, result.verified ? 1 : 0, JSON.stringify(result), startedAt);
      if (result.verified) sql.exec("INSERT INTO research_hypotheses (id, statement, status, evidence_json, created_at) VALUES (?, ?, ?, ?, ?)",
        crypto.randomUUID(), result.hypothesis, "supported_in_test_environment", JSON.stringify(result.evidence), startedAt);
    }
    const literatureResearch = await this.runLiteratureCycle(cycleNumber, startedAt);
    const gapReport = await this.researchGapReport();
    const autonomy = await runAutonomousCycle({ cycle_id: cycleId, now: startedAt }, {
      stateStore: {
        load: async () => {
          const value = sql.exec("SELECT value FROM runtime_meta WHERE key = 'autonomy_state'").toArray()[0]?.value;
          if (!value) return null;
          try { return JSON.parse(value); } catch { return null; }
        },
        save: async state => {
          sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('autonomy_state', ?)", JSON.stringify(state));
        }
      },
      observe: async () => {
        const sourceSummary = getAutonomousResearchSummary(sql);
        const capabilities = [
          { id: "registered_experiment_execution", label: "Execute four bounded, registered computational experiments", mode: "implemented", evidence: "engine/substrate-experiments.js" },
          { id: "persistent_research_archive", label: "Persist experiment results and cycle history", mode: "implemented", evidence: "workers/vishn-runtime.js#research_results" },
          { id: "provenance_filtered_memory_benchmark", label: "Evaluate temporal, access and provenance filters on synthetic memory fixtures", mode: "implemented", evidence: "engine/substrate-experiments.js#runMemoryRetrievalExperiment" },
          { id: "literature_metadata_retrieval", label: "Retrieve and persist Crossref bibliographic metadata", mode: sourceSummary.sources_retrieved > 0 ? "partial" : "degraded", evidence: "engine/literature-retrieval.js", detail: "Metadata retrieval only; source relevance and paper claims are not independently verified." },
          { id: "full_text_claim_verification", label: "Read primary research and verify claims against full text", mode: "not_implemented", evidence: null },
          { id: "general_reasoning", label: "General-purpose reasoning across open-ended tasks", mode: "not_implemented", evidence: null },
          { id: "autonomous_code_synthesis", label: "Generate, sandbox, test and safely promote novel runtime code", mode: "not_implemented", evidence: null },
          { id: "external_benchmarking", label: "Compare against independently administered frontier-system benchmarks", mode: "not_implemented", evidence: null }
        ];
        const total = Number(sql.exec("SELECT COUNT(*) AS count FROM research_results").one().count);
        const verifiedTotal = Number(sql.exec("SELECT COUNT(*) AS count FROM research_results WHERE verified = 1").one().count);
        return {
          capabilities,
          health: [
            { component: "durable_research_storage", status: "healthy", evidence: "runtime_meta and research_results tables are readable" },
            { component: "registered_experiment_suite", status: verified.length === results.length ? "healthy" : "degraded", evidence: verified.length + "/" + results.length + " experiments verified in current cycle" },
            { component: "literature_provider", status: literatureResearch.status === "failed" ? "degraded" : "healthy", evidence: "Crossref retrieval status: " + literatureResearch.status }
          ],
          measurements: { persisted_experiment_count: total, persisted_verified_count: verifiedTotal }
        };
      },
      propose: async () => null,
      evaluate: async () => { throw new Error("No autonomous candidate evaluator is registered."); }
    });
    const completedAt = new Date().toISOString();
    const summary = {
      trigger, cycle_number: cycleNumber, experiment_version: EXPERIMENT_VERSION,
      seed_schedule: seeds, experiments: results, literature_research: literatureResearch, autonomy,
      verified_count: verified.length, research_gaps: gapReport,
      production_code_changed: false, constitution_changed: false, next_cycle_ms: CYCLE_MS,
      interpretation: "Repeated seeded synthetic experiments provide robustness observations only. They are not literature research, independent replication, customer evidence, or proof of general intelligence."
    };
    sql.exec("INSERT INTO research_cycles (id, started_at, completed_at, status, experiment_count, verified_count, result_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
      cycleId, startedAt, completedAt, verified.length === results.length ? "completed" : "partially_verified",
      results.length, verified.length, JSON.stringify(summary));
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_cycle_at', ?)", completedAt);
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_cycle_id', ?)", cycleId);
    return { cycle_id: cycleId, started_at: startedAt, completed_at: completedAt, ...summary };
  }

  async status() {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const cycles = sql.exec("SELECT COUNT(*) AS count FROM research_cycles").one().count;
    const experiments = sql.exec("SELECT COUNT(*) AS count FROM research_results").one().count;
    const verified = sql.exec("SELECT COUNT(*) AS count FROM research_results WHERE verified = 1").one().count;
    const latest = sql.exec("SELECT result_json FROM research_cycles ORDER BY completed_at DESC LIMIT 1").toArray()[0];
    const meta = Object.fromEntries(sql.exec("SELECT key, value FROM runtime_meta").toArray().map(row => [row.key, row.value]));
    return {
      runtime: "Vishn Research Runtime", intelligence_system: "Vishn", state: "persistent",
      research_loop: "hourly_registered_synthetic_experiments_with_seed_rotation_and_gap_tracking",
      cycle_interval_seconds: CYCLE_MS / 1000, cycles_completed: cycles,
      experiments_executed: experiments, verified_experiments: verified,
      research_cycle_number: Number(meta.research_cycle_number || 0),
      last_cycle_at: meta.last_cycle_at || null,
      latest_cycle: latest ? JSON.parse(latest.result_json) : null,
      research_gaps: await this.researchGapReport(),
      model_dependency: "none",
      literature_research: getAutonomousResearchSummary(sql),
      autonomy: (() => {
        const value = meta.autonomy_state;
        if (!value) return { status: "not_yet_observed", cycle_count: 0, self_model: null };
        try {
          const state = JSON.parse(value);
          return { status: "persisted_operational_self_model", cycle_count: state.cycle_count, last_cycle_at: state.last_cycle_at, self_model: state.self_model, candidate_queue: state.candidate_queue || [] };
        } catch { return { status: "state_unreadable", cycle_count: 0, self_model: null }; }
      })(),
      capability_boundary: "This substrate executes four registered synthetic computational experiments and retrieves Crossref bibliographic metadata once per day. Retrieved metadata remains unverified; the runtime does not read full texts, synthesise paper claims, generate arbitrary executable code, or constitute a general-purpose reasoning intelligence."
    };
  }

  async researchArchive(limit = 10) {
    await this.ready;
    const bounded = Math.max(1, Math.min(50, Number(limit) || 10));
    return this.ctx.storage.sql.exec("SELECT id, cycle_id, experiment, version, verified, result_json, created_at FROM research_results ORDER BY created_at DESC LIMIT ?", bounded)
      .toArray().map(row => ({ ...row, verified: Boolean(row.verified), result: JSON.parse(row.result_json) }));
  }
}

export default {
  async scheduled(controller, env, ctx) {
    if (!isHourlyBoundary(controller.scheduledTime)) return;
    const stub = env.KERNEL.getByName("vishn-primary");
    ctx.waitUntil(stub.runCycle("scheduled_trigger"));
  },
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    const url = new URL(request.url), stub = env.KERNEL.getByName("vishn-primary");
    if (request.method !== "GET") return json({ error: "Read-only status surface." }, 405);
    if (url.pathname === "/health") return json({ ok: true, service: "vishn-research-runtime" });
    try {
      if (url.pathname === "/status") return json(await stub.status());
      if (url.pathname === "/research/latest") return json({ experiments: await stub.researchArchive(10) });
      if (url.pathname === "/research/gaps") return json(await stub.researchGapReport());
      if (url.pathname === "/research/literature") return json(await stub.literatureArchive(20));
      if (url.pathname === "/autonomy") { const state = await stub.status(); return json(state.autonomy); }
      return json({ error: "Not found." }, 404);
    } catch (error) {
      const message = String(error?.message || error);
      if (/Exceeded allowed rows read or written in Durable Objects free tier/i.test(message)) {
        return json({ error: "The research runtime has reached the account’s daily free-tier storage allowance. It resets at 00:00 UTC; the runtime will resume after the reset." }, 503);
      }
      return json({ error: "Research runtime storage is temporarily unavailable. No new result was recorded.", detail: message.slice(0, 240) }, 503);
    }
  }
};
