import test from "node:test";
import assert from "node:assert/strict";
import { runScheduledSalesAgent } from "../workers/sales-agent.js";

function databaseFixture() {
  const calls = [];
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
      for (const statement of statements) calls.push({ sql: statement.sql, args: statement.args });
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return { db, calls };
}

test("scheduled agent reviews only active paid workspaces and creates idempotent internal tasks", async () => {
  const { db, calls } = databaseFixture();
  const result = await runScheduledSalesAgent({ LEADS_DB: db }, new Date("2026-12-06T00:00:00.000Z"));
  assert.equal(result.workspaces_found, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.results[0].workspace_id, "workspace-a");
  assert.equal(result.results[0].tasks_created, 1);
  const leadQuery = calls.find(call => call.sql.includes("FROM customer_sales_leads"));
  assert.deepEqual(leadQuery.args, ["workspace-a", 150]);\n  const workspaceQuery = calls.find(call => call.sql.includes("JOIN customer_entitlements"));\n  assert.match(workspaceQuery.sql, /e\\.starts_at<=\\?/);\n  assert.deepEqual(workspaceQuery.args, ["2026-12-06T00:00:00.000Z", "2026-12-06T00:00:00.000Z", 50]);
  const taskWrite = calls.find(call => call.sql.includes("INSERT OR IGNORE INTO customer_sales_tasks"));
  assert.ok(taskWrite);
  assert.equal(taskWrite.args[1], "workspace-a");
  assert.ok(taskWrite.args[3]);
});

test("scheduled agent fails closed when the D1 binding is absent", async () => {
  await assert.rejects(() => runScheduledSalesAgent({}), /LEADS_DB binding is required/);
});
