/**
 * Event-sourced learning store with hash-chained audit records.
 *
 * - FileBackend: local persistent JSONL event log, mode 0600 inside a 0700 dir.
 * - MemoryBackend: ephemeral backend for tests.
 * - DurableObjectSqlBackend: SQLite table backend for Cloudflare Durable Objects.
 * No private teacher conversation or session record is written to the repository.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createInitialPolicy } from "./program-induction.js";
import { CONSTITUTIONS_BUNDLE_SHA256 } from "../constitutions.js";

const GENESIS_HASH = "0".repeat(64);

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}
export const hashEventBody = body => createHash("sha256").update(canonical(body)).digest("hex");
const clone = value => structuredClone(value);

function initialState() {
  return {
    schema_version: 1,
    constitution_bundle_sha256: CONSTITUTIONS_BUNDLE_SHA256,
    event_count: 0,
    last_hash: GENESIS_HASH,
    teachers: {},
    sessions: {},
    session_order: [],
    active_policy: createInitialPolicy(),
    policy_versions: [{ version: 0, policy_sha256: createInitialPolicy().policy_sha256, policy_snapshot: createInitialPolicy(), rollback: false, created_at: "genesis" }],
    capability_matrix: [],
    retention_jobs: [],
    budget_ledger: [],
    objectives: [],
    memory: {
      working: {},
      episodic: [],
      semantic: [],
      procedural: [],
      relational: [],
      temporal: [],
      experience: [],
      provenance: []
    },
    scheduler: {
      last_tick_at: null,
      last_tick_result: null,
      ticks_run: 0,
      active_session_id: null,
      paused: false,
      pause_reason: null
    }
  };
}

const pushBounded = (arr, item, max = 500) => {
  arr.push(item);
  if (arr.length > max) arr.splice(0, arr.length - max);
};

function applyEvent(state, event) {
  const next = state; // mutates only the private projection object
  const data = event.data || {};
  switch (event.type) {
    case "TEACHER_UPSERT": {
      const existing = next.teachers[data.id] || {
        id: data.id, label: data.label, kind: data.kind, model: data.model || null,
        sessions: 0, completed_sessions: 0, accepted_improvements: 0, rejected_improvements: 0,
        blocked_sessions: 0, failed_sessions: 0, holdout_delta_sum: 0,
        retention_checked: 0, retention_passed: 0, benchmark_profiles: {},
        domains_taught: [], created_at: event.at, updated_at: event.at
      };
      next.teachers[data.id] = {
        ...existing,
        label: data.label || existing.label,
        kind: data.kind || existing.kind,
        model: data.model !== undefined ? data.model : existing.model,
        updated_at: event.at
      };
      break;
    }
    case "SESSION_UPSERT": {
      const s = clone(data.session);
      const isNew = !next.sessions[s.id];
      next.sessions[s.id] = s;
      if (isNew) next.session_order.push(s.id);
      if (isNew && next.teachers[s.teacher.id]) {
        next.teachers[s.teacher.id].sessions += 1;
      }
      break;
    }
    case "TEACHER_STATS_UPDATED": {
      const teacher = next.teachers[data.id];
      if (teacher && data.patch && typeof data.patch === "object") {
        const allowed = [
          "completed_sessions", "accepted_improvements", "rejected_improvements",
          "blocked_sessions", "failed_sessions", "holdout_delta_sum",
          "retention_checked", "retention_passed", "benchmark_profiles", "domains_taught"
        ];
        const safePatch = {};
        for (const key of allowed) if (key in data.patch) safePatch[key] = clone(data.patch[key]);
        next.teachers[data.id] = { ...teacher, ...safePatch, updated_at: event.at };
      }
      break;
    }
    case "POLICY_COMMITTED": {
      const record = { ...clone(data.record), policy_snapshot: clone(data.policy) };
      if (record.version > next.active_policy.version) {
        next.active_policy = clone(data.policy);
        if (!next.policy_versions.some(p => p.policy_sha256 === record.policy_sha256)) {
          next.policy_versions.push(record);
          if (next.policy_versions.length > 200) next.policy_versions.splice(0, next.policy_versions.length - 200);
        }
      }
      break;
    }
    case "CAPABILITY_EVALUATED":
      pushBounded(next.capability_matrix, clone(data.row), 1000);
      break;
    case "RETENTION_UPSERT": {
      const job = clone(data.job);
      const index = next.retention_jobs.findIndex(j => j.id === job.id);
      if (index >= 0) next.retention_jobs[index] = job;
      else pushBounded(next.retention_jobs, job, 2000);
      break;
    }
    case "BUDGET_LEDGER_UPSERT": {
      const entry = clone(data.entry);
      const index = next.budget_ledger.findIndex(e => e.id === entry.id && e.kind === entry.kind);
      if (index >= 0) next.budget_ledger[index] = entry;
      else pushBounded(next.budget_ledger, entry, 20000);
      break;
    }
    case "OBJECTIVE_UPSERT": {
      const item = clone(data.objective);
      const index = next.objectives.findIndex(o => o.id === item.id);
      if (index >= 0) next.objectives[index] = item;
      else pushBounded(next.objectives, item, 2000);
      break;
    }
    case "MEMORY_RECORDED": {
      const { kind, entry } = data;
      if (kind === "working") next.memory.working = clone(entry);
      else if (Array.isArray(next.memory[kind])) pushBounded(next.memory[kind], clone(entry), 500);
      break;
    }
    case "SCHEDULER_UPDATED":
      next.scheduler = { ...next.scheduler, ...clone(data.patch) };
      break;
    default:
      throw new Error("Unknown store event type: " + event.type);
  }
  next.event_count = event.seq;
  next.last_hash = event.hash;
  return next;
}

export class MemoryBackend {
  constructor() { this.rows = []; }
  loadEvents() { return clone(this.rows); }
  appendEvent(event) { this.rows.push(clone(event)); }
}

export class FileBackend {
  constructor(dir, { fileName = "learning-events.jsonl" } = {}) {
    this.dir = path.resolve(dir);
    this.file = path.join(this.dir, fileName);
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    fs.chmodSync(this.dir, 0o700);
    if (!fs.existsSync(this.file)) {
      const fd = fs.openSync(this.file, "w", 0o600);
      fs.closeSync(fd);
    }
    fs.chmodSync(this.file, 0o600);
  }
  loadEvents() {
    const raw = fs.readFileSync(this.file, "utf8");
    if (!raw.trim()) return [];
    const lines = raw.split("\n");
    const events = [];
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      try { events.push(JSON.parse(lines[i])); }
      catch (error) { throw new Error(`Corrupt learning event log at line ${i + 1}: ${error.message}`); }
    }
    return events;
  }
  appendEvent(event) {
    const fd = fs.openSync(this.file, "a");
    try {
      fs.writeSync(fd, JSON.stringify(event) + "\n");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.chmodSync(this.file, 0o600);
  }
}

export class DurableObjectSqlBackend {
  constructor(storageSql) {
    this.sql = storageSql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS vishn_learning_events (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, type TEXT NOT NULL, at TEXT NOT NULL, actor TEXT NOT NULL, data_json TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL UNIQUE)");
  }
  loadEvents() {
    return this.sql.exec("SELECT seq, id, type, at, actor, data_json, prev_hash, hash FROM vishn_learning_events ORDER BY seq ASC").toArray()
      .map(r => ({ seq: r.seq, id: r.id, type: r.type, at: r.at, actor: r.actor, data: JSON.parse(r.data_json), prev_hash: r.prev_hash, hash: r.hash }));
  }
  appendEvent(e) {
    this.sql.exec("INSERT INTO vishn_learning_events (seq, id, type, at, actor, data_json, prev_hash, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      e.seq, e.id, e.type, e.at, e.actor, JSON.stringify(e.data), e.prev_hash, e.hash);
  }
}

export class LearningStore {
  constructor(backend = new MemoryBackend(), { clock = () => new Date() } = {}) {
    this.backend = backend;
    this.clock = clock;
    this.state = initialState();
    const events = this.backend.loadEvents();
    let prev = GENESIS_HASH;
    events.forEach((event, index) => {
      const expectedSeq = index + 1;
      const body = { seq: event.seq, id: event.id, type: event.type, at: event.at, actor: event.actor, data: event.data, prev_hash: event.prev_hash };
      if (event.seq !== expectedSeq || event.prev_hash !== prev || hashEventBody(body) !== event.hash) {
        throw new Error(`Learning event chain integrity failure at sequence ${event.seq}.`);
      }
      this.state = applyEvent(this.state, event);
      prev = event.hash;
    });
  }

  nowIso() {
    const d = this.clock();
    return (d instanceof Date ? d : new Date(d)).toISOString();
  }

  append(type, data, actor = "system") {
    const body = {
      seq: this.state.event_count + 1,
      id: `evt_${this.state.event_count + 1}_${createHash("sha256").update(canonical(data)).digest("hex").slice(0, 10)}`,
      type,
      at: this.nowIso(),
      actor: String(actor || "system"),
      data: clone(data),
      prev_hash: this.state.last_hash
    };
    const event = { ...body, hash: hashEventBody(body) };
    this.backend.appendEvent(event);
    this.state = applyEvent(this.state, event);
    return clone(event);
  }

  verifyChain() {
    const events = this.backend.loadEvents();
    let prev = GENESIS_HASH;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const body = { seq: e.seq, id: e.id, type: e.type, at: e.at, actor: e.actor, data: e.data, prev_hash: e.prev_hash };
      if (e.seq !== i + 1 || e.prev_hash !== prev || hashEventBody(body) !== e.hash) {
        return { ok: false, broken_at_seq: e.seq, verified_events: i };
      }
      prev = e.hash;
    }
    return { ok: true, verified_events: events.length, head_hash: prev };
  }

  upsertTeacher(info) { this.append("TEACHER_UPSERT", info, info.id || "system"); return clone(this.state.teachers[info.id]); }
  updateTeacherStats(id, patch) { this.append("TEACHER_STATS_UPDATED", { id, patch }, "training-engine"); }
  saveSession(session) { this.append("SESSION_UPSERT", { session }, session.teacher?.id || "training-engine"); return clone(session); }
  commitPolicy(policy, record) { this.append("POLICY_COMMITTED", { policy, record }, record.teacher_id || "training-engine"); }
  recordCapability(row) { this.append("CAPABILITY_EVALUATED", { row }, "evaluator"); }
  saveRetentionJob(job) { this.append("RETENTION_UPSERT", { job }, "retention-scheduler"); }
  upsertBudgetEntry(entry) { this.append("BUDGET_LEDGER_UPSERT", { entry }, "budget-guard"); }
  saveObjective(objective) { this.append("OBJECTIVE_UPSERT", { objective }, "training-scheduler"); }
  recordMemory(kind, entry) { this.append("MEMORY_RECORDED", { kind, entry }, "memory-substrate"); }
  updateScheduler(patch) { this.append("SCHEDULER_UPDATED", { patch }, "scheduler"); }

  getSession(id) { return this.state.sessions[id] ? clone(this.state.sessions[id]) : null; }
  listSessions({ limit = 50, offset = 0, teacherId, status } = {}) {
    const ids = [...this.state.session_order].reverse();
    const filtered = ids.map(id => this.state.sessions[id]).filter(s =>
      (!teacherId || s.teacher.id === teacherId) && (!status || s.status === status)
    );
    return {
      total: filtered.length,
      items: clone(filtered.slice(Math.max(0, offset), Math.max(0, offset) + Math.min(200, limit)))
    };
  }
  getPolicy() { return clone(this.state.active_policy); }
  getBudgetSummary(now = this.nowIso()) {
    const day = String(now).slice(0, 10);
    const map = new Map();
    for (const e of this.state.budget_ledger) {
      const key = e.reservation_id || e.id;
      const current = map.get(key);
      if (!current || e.kind === "reconciled") map.set(key, e);
    }
    let spentTodayUsd = 0, reservedTodayUsd = 0, callsToday = 0, totalCostUsd = 0, inputTokensToday = 0, outputTokensToday = 0;
    for (const e of map.values()) {
      const isToday = String(e.at).slice(0, 10) === day;
      if (e.kind === "reconciled") {
        totalCostUsd += Number(e.cost_usd || 0);
        if (isToday) { spentTodayUsd += Number(e.cost_usd || 0); callsToday += 1; inputTokensToday += e.input_tokens || 0; outputTokensToday += e.output_tokens || 0; }
      } else if (isToday) {
        reservedTodayUsd += Number(e.estimated_cost_usd || 0);
      }
    }
    return { day, spent_today_usd: spentTodayUsd, outstanding_reserved_usd: reservedTodayUsd, calls_today: callsToday, total_cost_usd: totalCostUsd, input_tokens_today: inputTokensToday, output_tokens_today: outputTokensToday };
  }

  publicSummary() {
    const sessions = Object.values(this.state.sessions);
    return {
      active_policy_version: this.state.active_policy.version,
      active_policy_sha256: this.state.active_policy.policy_sha256,
      sessions_total: sessions.length,
      sessions_with_accepted_improvement: sessions.filter(s => s.promotion?.accepted === true).length,
      retention_jobs_passed: this.state.retention_jobs.filter(j => j.status === "passed").length,
      teachers_tracked: Object.keys(this.state.teachers).length,
      event_chain: this.verifyChain(),
      private_records_included: false
    };
  }
}
