import test from "node:test";
import assert from "node:assert/strict";
import { runScheduledSalesAgent } from "../workers/sales-agent.js";

function databaseFixture() {
  const calls = [];
  const batchSizes = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async all() {
          calls.push({ sql: this.sql, args: this.args });
          if (this.sql.includes("SELECT DISTINCT w.id AS workspace_id")) return { results: [{ workspace_id: "workspace-a" }] };
          if (this.sql.includes("FROM customer_sales_leads")) return { results: [{
            id: "lead-a", name: "Buyer", company: "Acme", need: "Reduce fulfilment cost",
            stage: "qualified", next_follow_up_at: "2026-12-01T00:00:00.000Z",
            deal_value: null, currency: "USD"
          }] };
          if (this.sql.includes("FROM customer_sales_activities")) return { results: [] };
          return { results: [] };
        },
        async first() { return null; },
        async run() { calls.push({ sql: this.sql, args: this.args }); return { meta: { changes: 1 } }; }
      };
      return statement;
    },
    async batch(statements) {
      batchSizes.push(statements.length);
      for (const statement of statements) calls.push({ sql: statement.sql, args: statement.args });
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return { db, calls, batchSizes };
}

test("scheduled agent reviews only active paid workspaces and creates idempotent internal tasks", async () => {
  const { db, calls } = databaseFixture();
  const now = new Date("2026-12-06T00:00:00.000Z");
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, now);
  assert.equal(result.workspaces_found, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].workspace_id, "workspace-a");
  assert.equal(result.results[0].tasks_created, 1);

  const leadQuery = calls.find(call => call.sql.includes("FROM customer_sales_leads"));
  assert.deepEqual(leadQuery.args, ["workspace-a", now.toISOString(), 150]);
  assert.match(leadQuery.sql, /next_follow_up_at<=\?/);
  assert.match(leadQuery.sql, /updated_at ASC LIMIT/);

  const workspaceQuery = calls.find(call => call.sql.includes("JOIN customer_entitlements"));
  assert.match(workspaceQuery.sql, /e\.starts_at<=\?/);
  assert.match(workspaceQuery.sql, /LEFT JOIN \(SELECT workspace_id,MAX\(created_at\)/);
  assert.match(workspaceQuery.sql, /ORDER BY COALESCE\(r\.last_run_at,''\)/);
  assert.deepEqual(workspaceQuery.args, [now.toISOString(), now.toISOString(), 50]);

  const taskWrite = calls.find(call => call.sql.includes("INSERT OR IGNORE INTO customer_sales_tasks"));
  assert.ok(taskWrite);
  assert.equal(taskWrite.args[1], "workspace-a");
  assert.ok(taskWrite.args[3]);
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
test("scheduled agent fails closed when the D1 binding is absent", async () => {
  await assert.rejects(() => runScheduledSalesAgent({}), /LEADS_DB binding is required/);
});
