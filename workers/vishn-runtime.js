import { DurableObject } from "cloudflare:workers";
import { runRepresentationExperiment, runTemporalPredictionExperiment } from "../engine/substrate-experiments.js";
import { buildSelfModel } from "../engine/self-model.js";
import { runAutonomousResearchCycle, identifyResearchGaps } from "../engine/autonomous-research.js";

/**
 * Sesha / Vishn persistent computational substrate — first deployed kernel.
 * Model-free bounded experiment runtime. Not a general-purpose AI model.
 */
const CYCLE_MS = 60 * 1000;
const EXPERIMENT_VERSION = "substrate-exp-001";
const json = (value, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store" } });

export class VishnKernel extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx; this.env = env;
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const sql = ctx.storage.sql;
      sql.exec("CREATE TABLE IF NOT EXISTS research_cycles (id TEXT PRIMARY KEY, started_at TEXT NOT NULL, completed_at TEXT NOT NULL, status TEXT NOT NULL, experiment_count INTEGER NOT NULL, verified_count INTEGER NOT NULL, result_json TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_results (id TEXT PRIMARY KEY, cycle_id TEXT NOT NULL, experiment TEXT NOT NULL, version TEXT NOT NULL, verified INTEGER NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_hypotheses (id TEXT PRIMARY KEY, statement TEXT NOT NULL, status TEXT NOT NULL, evidence_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS runtime_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS autonomous_research_cycles (id TEXT PRIMARY KEY, generated_at TEXT NOT NULL, status TEXT NOT NULL, record_json TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS autonomous_research_sources (source_id TEXT PRIMARY KEY, title TEXT NOT NULL, url TEXT NOT NULL, doi TEXT, abstract TEXT, metadata_json TEXT NOT NULL, retrieved_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS autonomous_research_hypotheses (id TEXT PRIMARY KEY, gap_id TEXT NOT NULL, status TEXT NOT NULL, hypothesis_json TEXT NOT NULL, created_at TEXT NOT NULL)");
      sql.exec("CREATE TABLE IF NOT EXISTS research_gap_schedule (gap_id TEXT PRIMARY KEY, last_attempt_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0)");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('schema_version', '1')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('runtime_name', 'Sesha')");
      sql.exec("INSERT OR IGNORE INTO runtime_meta (key, value) VALUES ('intelligence_owner', 'Vishn')");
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
    let independentResearch;
    try { independentResearch = await this.runIndependentResearchCycle(); }
    catch (error) { independentResearch = { status: "failed", error: String(error?.message || error).slice(0, 300) }; }
    for (const result of results) {
      sql.exec("INSERT INTO research_results (id, cycle_id, experiment, version, verified, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        crypto.randomUUID(), cycleId, result.experiment, result.version, result.verified ? 1 : 0, JSON.stringify(result), startedAt);
      if (result.verified) sql.exec("INSERT INTO research_hypotheses (id, statement, status, evidence_json, created_at) VALUES (?, ?, ?, ?, ?)",
        crypto.randomUUID(), result.hypothesis, "supported_in_test_environment", JSON.stringify(result.evidence), startedAt);
    }
    const completedAt = new Date().toISOString();
    const summary = { trigger, experiment_version: EXPERIMENT_VERSION, experiments: results, verified_count: verified.length, independent_research: independentResearch,
      production_code_changed: false, constitution_changed: false, next_cycle_ms: CYCLE_MS };
    sql.exec("INSERT INTO research_cycles (id, started_at, completed_at, status, experiment_count, verified_count, result_json) VALUES (?, ?, ?, ?, ?, ?, ?)",
      cycleId, startedAt, completedAt, verified.length === results.length ? "completed" : "partially_verified",
      results.length, verified.length, JSON.stringify(summary));
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_cycle_at', ?)", completedAt);
    sql.exec("INSERT OR REPLACE INTO runtime_meta (key, value) VALUES ('last_cycle_id', ?)", cycleId);
    return { cycle_id: cycleId, started_at: startedAt, completed_at: completedAt, ...summary };
  }



  async runIndependentResearchCycle() {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const now = new Date();
    const model = buildSelfModel({ now });
    const failedRows = sql.exec("SELECT experiment, MAX(created_at) AS created_at FROM research_results WHERE verified = 0 GROUP BY experiment ORDER BY created_at DESC LIMIT 5").toArray();
    const failures = failedRows.map(row => ({
      id: "experiment-" + String(row.experiment).replace(/[^a-zA-Z0-9_-]/g, "-"),
      summary: "Investigate repeated unverified experiment outcomes: " + row.experiment,
      severity: "high"
    }));
    const allGaps = identifyResearchGaps({ self_model: model, failures });
    const schedules = new Map(sql.exec("SELECT gap_id, last_attempt_at FROM research_gap_schedule").toArray()
      .map(row => [row.gap_id, row.last_attempt_at]));
    const due = allGaps.filter(gap => {
      const last = schedules.get(gap.id);
      return !last || now.getTime() - new Date(last).getTime() >= 6 * 60 * 60 * 1000;
    }).slice(0, 1);
    if (!due.length) return { status: "waiting_for_research_interval", gaps_known: allGaps.length, next_interval_hours: 6 };

    for (const gap of due) {
      sql.exec("INSERT INTO research_gap_schedule (gap_id, last_attempt_at, attempts) VALUES (?, ?, 1) ON CONFLICT(gap_id) DO UPDATE SET last_attempt_at = excluded.last_attempt_at, attempts = attempts + 1",
        gap.id, now.toISOString());
    }

    const selectedIds = new Set(due.map(gap => gap.id));
    const selectedModel = {
      capabilities: model.capabilities.filter(capability => selectedIds.has("capability:" + capability.id))
    };
    const selectedFailures = failures.filter(failure => selectedIds.has("failure:" + failure.id));
    return runAutonomousResearchCycle({
      now,
      cycle_id: crypto.randomUUID(),
      self_model: selectedModel,
      failures: selectedFailures,
      max_gaps: 1,
      max_sources_per_gap: 5
    }, {
      searchSources: async (query, options) => {
        const endpoint = new URL("https://api.crossref.org/works");
        endpoint.searchParams.set("query.bibliographic", query);
        endpoint.searchParams.set("rows", String(options.limit));
        endpoint.searchParams.set("select", "DOI,title,author,published,URL,abstract,publisher");
        const response = await fetch(endpoint.toString(), {
          headers: { "accept": "application/json", "user-agent": "VishnAI-Research/0.1 (scholarly metadata retrieval)" },
          signal: AbortSignal.timeout(9000)
        });
        if (!response.ok) throw new Error("Crossref retrieval returned HTTP " + response.status);
        const payload = await response.json();
        const items = Array.isArray(payload?.message?.items) ? payload.message.items : [];
        return items.map(item => ({
          title: Array.isArray(item.title) ? item.title[0] : "",
          doi: item.DOI || "",
          url: item.URL || "",
          authors: Array.isArray(item.author) ? item.author.map(author => [author.given, author.family].filter(Boolean).join(" ")) : [],
          published_at: item.published?.["date-parts"]?.[0]?.join("-") || "",
          abstract: String(item.abstract || "").replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim(),
          publisher: item.publisher || "Crossref"
        }));
      },
      persist: async record => {
        sql.exec("INSERT INTO autonomous_research_cycles (id, generated_at, status, record_json) VALUES (?, ?, ?, ?)",
          record.cycle_id, record.generated_at, record.status, JSON.stringify(record));
        for (const source of record.sources) {
          sql.exec("INSERT OR IGNORE INTO autonomous_research_sources (source_id, title, url, doi, abstract, metadata_json, retrieved_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            source.source_id, source.title, source.url, source.doi, source.abstract, JSON.stringify(source), source.retrieved_at);
        }
        for (const hypothesis of record.hypotheses) {
          sql.exec("INSERT INTO autonomous_research_hypotheses (id, gap_id, status, hypothesis_json, created_at) VALUES (?, ?, ?, ?, ?)",
            record.cycle_id + ":" + hypothesis.hypothesis_id, hypothesis.gap_id, hypothesis.status,
            JSON.stringify(hypothesis), record.generated_at);
        }
      }
    });
  }

  async independentResearchArchive(limit = 10) {
    await this.ready;
    const bounded = Math.max(1, Math.min(50, Number(limit) || 10));
    return this.ctx.storage.sql.exec(
      "SELECT id, generated_at, status, record_json FROM autonomous_research_cycles ORDER BY generated_at DESC LIMIT ?", bounded
    ).toArray().map(row => ({ id: row.id, generated_at: row.generated_at, status: row.status, record: JSON.parse(row.record_json) }));
  }

  async status() {
    await this.ready;
    const sql = this.ctx.storage.sql;
    const cycles = sql.exec("SELECT COUNT(*) AS count FROM research_cycles").one().count;
    const experiments = sql.exec("SELECT COUNT(*) AS count FROM research_results").one().count;
    const verified = sql.exec("SELECT COUNT(*) AS count FROM research_results WHERE verified = 1").one().count;
    const latest = sql.exec("SELECT result_json FROM research_cycles ORDER BY completed_at DESC LIMIT 1").toArray()[0];
    const independentCycles = sql.exec("SELECT COUNT(*) AS count FROM autonomous_research_cycles").one().count;
    const independentSources = sql.exec("SELECT COUNT(*) AS count FROM autonomous_research_sources").one().count;
    const meta = Object.fromEntries(sql.exec("SELECT key, value FROM runtime_meta").toArray().map(row => [row.key, row.value]));
    return { runtime: "Sesha", intelligence_system: "Vishn", state: "persistent", research_loop: "scheduled",
      cycle_interval_seconds: CYCLE_MS / 1000, cycles_completed: cycles, experiments_executed: experiments,
      verified_experiments: verified, independent_research_cycles: independentCycles, scholarly_sources_archived: independentSources, last_cycle_at: meta.last_cycle_at || null,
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
  async scheduled(controller, env, ctx) {
    const stub = env.KERNEL.getByName("vishn-primary");
    ctx.waitUntil(stub.runCycle("scheduled_trigger"));
  },
  async fetch(request, env) {
    const url = new URL(request.url), stub = env.KERNEL.getByName("vishn-primary");
    if (request.method !== "GET") return json({ error: "Read-only status surface." }, 405);
    if (url.pathname === "/health") return json({ ok: true, service: "sesha-vishn-runtime" });
    if (url.pathname === "/status") return json(await stub.status());
    if (url.pathname === "/research/latest") return json({ experiments: await stub.researchArchive(10) });
    if (url.pathname === "/research/independent/latest") return json({ cycles: await stub.independentResearchArchive(10) });
    return json({ error: "Not found." }, 404);
  }
};
