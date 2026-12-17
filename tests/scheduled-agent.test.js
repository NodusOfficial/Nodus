import test from "node:test";
import assert from "node:assert/strict";
import { runScheduledSalesAgent } from "../workers/sales-agent.js";

function databaseFixture({ existingTasks = [], leads = null, activities = [], businessProfile = null } = {}) {
  const calls = [];
  const batchSizes = [];
  const insertedTasks = [];
  const persistedTasks = existingTasks.map(task => ({ ...task }));
  const defaultLeads = [{
    id: "lead-a", name: "Buyer", company: "Acme", need: "Reduce fulfilment cost",
    stage: "qualified", next_follow_up_at: "2026-12-01T00:00:00.000Z",
    deal_value: null, currency: "USD"
  }];
  const db = {
    prepare(sql) {
      const statement = {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async all() {
          calls.push({ sql: this.sql, args: this.args });
          if (this.sql.includes("SELECT DISTINCT w.id AS workspace_id")) return { results: [{ workspace_id: "workspace-a" }] };
          if (this.sql.includes("FROM customer_sales_tasks") && this.sql.includes("idempotency_key IN")) return { results: insertedTasks.map(args => ({
            id: args[0], idempotency_key: args[3], lead_id: args[2], title: args[4], description: args[5],
            priority: args[6], requires_approval: 1, status: "open"
          })) };
          if (this.sql.includes("FROM customer_sales_tasks") && this.sql.includes("id IN")) return { results: persistedTasks.filter(task => this.args.slice(1).includes(task.id)) };
          if (this.sql.includes("FROM customer_sales_tasks") && this.sql.includes("status IN")) return { results: [
            ...persistedTasks.filter(task => ["open", "in_progress"].includes(task.status)),
            ...insertedTasks.map(args => ({ id: args[0], idempotency_key: args[3], lead_id: args[2], status: "open" }))
          ] };
          if (this.sql.includes("FROM customer_sales_leads")) return { results: leads || defaultLeads };
          if (this.sql.includes("FROM customer_sales_activities")) return { results: activities };
          return { results: [] };
        },
        async first() { if (this.sql.includes("FROM customer_business_profiles")) return businessProfile; return null; },
        async run() { calls.push({ sql: this.sql, args: this.args }); return { meta: { changes: 1 } }; }
      };
      return statement;
    },
    async batch(statements) {
      batchSizes.push(statements.length);
      for (const statement of statements) {
        calls.push({ sql: statement.sql, args: statement.args });
        if (statement.sql.includes("UPDATE customer_sales_tasks SET status='done'")) {
          const task = persistedTasks.find(item => item.id === statement.args[4]);
          if (task) Object.assign(task, { status: "done", auto_resolved_at: statement.args[1], auto_resolution_reason: statement.args[2] });
        } else if (statement.sql.includes("INSERT INTO customer_sales_tasks")) {
          const existing = persistedTasks.find(item => item.idempotency_key === statement.args[3]);
          if (existing && existing.status === "done" && existing.auto_resolved_at) {
            Object.assign(existing, { status: "open", auto_resolved_at: "", auto_resolution_reason: "" });
          } else if (!existing) insertedTasks.push(statement.args);
        }
      }
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return { db, calls, batchSizes, persistedTasks, insertedTasks };
}

test("scheduled agent reviews only active paid workspaces and creates idempotent internal tasks", async () => {
  const { db, calls } = databaseFixture();
  const now = new Date("2026-12-06T00:00:00.000Z");
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, now);
  assert.equal(result.workspaces_found, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].workspace_id, "workspace-a");
  assert.equal(result.results[0].tasks_created, 1);
  assert.equal(result.results[0].verification_passed, true);
  assert.equal(result.results[0].verified_tasks, 1);
  assert.equal(result.results[0].intelligence_candidates, 1);
  assert.equal(result.results[0].quantum_hardware_used, false);

  const leadQuery = calls.find(call => call.sql.includes("FROM customer_sales_leads"));
  assert.deepEqual(leadQuery.args, ["workspace-a", now.toISOString(), 150]);
  assert.match(leadQuery.sql, /next_follow_up_at<=\?/);
  assert.match(leadQuery.sql, /updated_at ASC LIMIT/);

  const workspaceQuery = calls.find(call => call.sql.includes("JOIN customer_entitlements"));
  assert.match(workspaceQuery.sql, /e\.starts_at<=\?/);
  assert.match(workspaceQuery.sql, /LEFT JOIN \(SELECT workspace_id,MAX\(created_at\)/);
  assert.match(workspaceQuery.sql, /ORDER BY COALESCE\(r\.last_run_at,''\)/);
  assert.deepEqual(workspaceQuery.args, [now.toISOString(), now.toISOString(), 50]);

  const taskWrite = calls.find(call => call.sql.includes("INSERT INTO customer_sales_tasks"));
  assert.ok(taskWrite);
  assert.equal(taskWrite.args[1], "workspace-a");
  assert.ok(taskWrite.args[3]);
});

test("scheduled Central Intelligence consumes the workspace Business Memory profile", async () => {
  const profile={company:"Northstar Supply",industry:"Wholesale distribution",revenue_model:"B2B recurring supply",target_customers:"Regional retailers",sales_process:"Qualification to proposal",profile_status:"complete"};
  const {db,calls}=databaseFixture({businessProfile:profile});
  const result=await runScheduledSalesAgent({LEADS_DB:db},new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed,1);
  const run=calls.find(call=>call.sql.includes("INSERT INTO customer_sales_agent_runs")&&call.args?.[2]==="completed");
  const report=JSON.parse(run.args[5]);
  assert.equal(report.deterministic_review.central_intelligence.business_context.industry,"Wholesale distribution");
  assert.equal(report.deterministic_review.central_intelligence.business_context.profile_status,"complete");
  assert.equal(report.decision_intelligence.candidate_count,1);
  assert.equal(report.decision_intelligence.optimization_benchmark.quantum_hardware_used,false);
  assert.equal(report.deterministic_review.proposals[0].decision_intelligence.probability_basis,"insufficient_verified_history");
  assert.ok(report.deterministic_review.proposals[0].decision_intelligence.evidence_confidence_score>0);
});

test("scheduled agent automatically resolves only obsolete NODUS tasks and verifies the write", async () => {
  const { db, calls, persistedTasks } = databaseFixture({
    existingTasks: [{
      id: "task-obsolete", workspace_id: "workspace-a", lead_id: "lead-a",
      idempotency_key: "workspace-a:lead-a:no_recent_customer_activity:2026-11-01",
      status: "in_progress", auto_resolved_at: "", auto_resolution_reason: ""
    }]
  });
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].tasks_auto_resolved, 1);
  assert.equal(result.results[0].verified_auto_resolutions, 1);
  assert.equal(result.results[0].verification_passed, true);
  assert.equal(persistedTasks[0].status, "done");
  assert.equal(persistedTasks[0].auto_resolution_reason, "condition_no_longer_detected");
  assert.ok(calls.some(call => call.sql.includes("UPDATE customer_sales_tasks SET status='done'")));
});

test("scheduled agent does not auto-resolve when the input window may be truncated", async () => {
  const fullLeadWindow = Array.from({ length: 150 }, (_, index) => ({
    id: "lead-" + index, name: "Buyer " + index, company: "Company " + index,
    stage: "qualified", next_follow_up_at: "2026-12-01T00:00:00.000Z", currency: "USD"
  }));
  const { db, persistedTasks } = databaseFixture({
    leads: fullLeadWindow,
    existingTasks: [{
      id: "task-obsolete", workspace_id: "workspace-a", lead_id: "lead-a",
      idempotency_key: "workspace-a:lead-a:no_recent_customer_activity:2026-11-01",
      status: "open", auto_resolved_at: "", auto_resolution_reason: ""
    }]
  });
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].tasks_auto_resolved, 0);
  assert.equal(persistedTasks[0].status, "open");
});

test("scheduled agent persists per-workspace failures so broken tenants do not monopolise dispatch", async () => {
  const { db, calls } = databaseFixture();
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM customer_sales_leads")) {
      statement.all = async () => { throw new Error("simulated tenant data failure"); };
    }
    return statement;
  };
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.failed, 1);
  assert.equal(result.results[0].status, "failed");
  const failureRecord = calls.find(call => call.sql.includes("INSERT INTO customer_sales_agent_runs") && call.sql.includes("'failed'"));
  assert.ok(failureRecord);
  assert.match(failureRecord.args[2], /simulated tenant data failure/);
});

test("scheduled agent chunks large task batches without dropping proposals", async () => {
  const { db, batchSizes } = databaseFixture();
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM customer_sales_leads")) {
      statement.all = async () => ({ results: Array.from({ length: 120 }, (_, i) => ({
        id: "lead-" + i, name: "Buyer " + i, company: "Company " + i, stage: "qualified",
        next_follow_up_at: "2026-12-01T00:00:00.000Z", currency: "USD"
      })) });
    }
    return statement;
  };
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].proposals, 120);
  assert.equal(result.results[0].tasks_created, 120);
  assert.deepEqual(batchSizes, [50, 50, 20]);
});
test("paused workspaces record a heartbeat and rotate out of the dispatch head", async () => {
  const { db, calls } = databaseFixture();
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM customer_sales_agent_settings")) {
      statement.first = async () => ({ enabled: 0, stale_after_days: 7 });
    }
    return statement;
  };
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.paused, 1);
  assert.equal(result.results[0].status, "paused");
  assert.ok(calls.some(call => call.sql.includes("INSERT INTO customer_sales_agent_runs")));
});
test("valid model advice is schema-normalised and deterministic metrics remain authoritative", async () => {
  const { db, calls } = databaseFixture();
  const advice = { executive_summary: "Review the overdue account.", qualification_gaps: [], priority_actions: [{ lead_id: "lead-a", action: "Review the buyer context" }], draft_follow_ups: [{ lead_id: "lead-a", body: "Draft only", evidence_used: ["Recorded overdue follow-up"] }], risks: [], metrics: { revenue: 999999 } };
  const result = await runScheduledSalesAgent({ LEADS_DB: db, AI: { run: async () => ({ response: JSON.stringify(advice) }) } }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].ai_status, "completed");
  const saved = calls.find(call => call.sql.includes("INSERT INTO customer_sales_agent_runs") && call.args?.[2] === "completed");
  const report = JSON.parse(saved.args[5]);
  assert.equal(report.strategic_analysis.advisory_only, true);
  assert.equal(report.strategic_analysis.priority_actions[0].requires_approval, true);
  assert.deepEqual(report.strategic_analysis.metrics, report.deterministic_review.summary);
  assert.deepEqual(report.strategic_analysis.draft_follow_ups, []);
  assert.equal(report.strategic_analysis.drafts_suppressed, 1);
  assert.equal(report.strategic_analysis.metrics.revenue, undefined);
});

test("malformed model output falls back to deterministic analysis without failing the customer run", async () => {
  const { db, calls } = databaseFixture();
  const result = await runScheduledSalesAgent({ LEADS_DB: db, AI: { run: async () => ({ response: "not valid JSON" }) } }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].model, "deterministic");
  const saved = calls.find(call => call.sql.includes("INSERT INTO customer_sales_agent_runs") && call.args?.[2] === "completed");
  const report = JSON.parse(saved.args[5]);
  assert.match(report.ai_status, /invalid_output/);
  assert.equal(report.deterministic_review.proposals.length, 1);
});
test("scheduled agent fails closed when the D1 binding is absent", async () => {
  await assert.rejects(() => runScheduledSalesAgent({}), /LEADS_DB binding is required/);
});

test("scheduled agent fails closed when persisted task state does not match its proposal", async () => {
  const { db, calls } = databaseFixture();
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const statement = originalPrepare(sql);
    if (sql.includes("FROM customer_sales_tasks")) {
      statement.all = async () => ({ results: [{ idempotency_key: "wrong-key", lead_id: "lead-a", title: "Wrong", description: "", priority: "low", requires_approval: 0, status: "open" }] });
    }
    return statement;
  };
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.failed, 1);
  assert.equal(result.results[0].status, "failed");
  assert.equal(result.results[0].verification_passed, false);
  const runRecord = calls.find(call => call.sql.includes("INSERT INTO customer_sales_agent_runs") && call.sql.includes("VALUES (?,?,?,?,?,?,?)"));
  assert.ok(runRecord);
  assert.equal(runRecord.args[2], "failed");
  assert.match(runRecord.args[5], /verification_error/);
});


test("scheduled sales intelligence does not call an external model", async () => {
  const { db } = databaseFixture();
  let aiCalls = 0;
  const result = await runScheduledSalesAgent({ LEADS_DB: db, AI: { async run() { aiCalls++; throw new Error("external model must not be called"); } } }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.completed, 1);
  assert.equal(aiCalls, 0);
});
