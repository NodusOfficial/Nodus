import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

test("schema migration numbers are unique", async () => {
  const files = (await readdir(new URL("../schema/", import.meta.url)))
    .filter((name) => /^\d+_.+\.sql$/.test(name));
  const numbers = files.map((name) => name.match(/^(\d+)_/)[1]);
  assert.equal(new Set(numbers).size, numbers.length, "duplicate migration number found");
});

test("future workspace task idempotency is tenant-scoped", async () => {
  const sql = await readFile(new URL("../docs/future/0014_workspace_sales_operations.sql", import.meta.url), "utf8");
  assert.match(sql, /workspace_tasks_idempotency_idx ON workspace_tasks\(workspace_id, idempotency_key\)/);
});


test("reserved workspace schema stays outside the active migration directory", async () => {
  const files = await readdir(new URL("../schema/", import.meta.url));
  assert.equal(files.includes("0014_workspace_sales_operations.sql"), false);
  const config = await readFile(new URL("../wrangler.migrations.toml", import.meta.url), "utf8");
  assert.ok(config.includes('migrations_dir = "schema"'));
});


test("revenue outcome ledger migration is tracked and tenant-safe", async () => {
  const sql = await readFile(new URL("../schema/0018_customer_revenue_outcomes.sql", import.meta.url), "utf8");
  assert.match(sql, /workspace_id TEXT NOT NULL REFERENCES customer_workspaces\(id\) ON DELETE CASCADE/);
  assert.match(sql, /lead_id TEXT NOT NULL REFERENCES customer_sales_leads\(id\) ON DELETE CASCADE/);
  assert.match(sql, /UNIQUE\(workspace_id,idempotency_key\)/);
  assert.match(sql, /outcome_type IN \('won','lost','no_decision','renewed','expanded','contracted'\)/);
  assert.match(sql, /verification_status IN \('operator_recorded','source_verified','disputed'\)/);
  assert.match(sql, /CREATE INDEX IF NOT EXISTS customer_sales_outcomes_workspace_idx/);
  assert.match(sql, /CREATE INDEX IF NOT EXISTS customer_sales_outcomes_lead_idx/);
});


test("specialist runtime stores tenant-scoped jobs, steps and reviewable assets",async()=>{
 const sql=await readFile(new URL("../schema/0020_specialist_agent_runtime.sql",import.meta.url),"utf8");
 assert.match(sql,/customer_agent_jobs/);
 assert.match(sql,/customer_agent_steps/);
 assert.match(sql,/customer_agent_assets/);
 assert.match(sql,/workspace_id TEXT NOT NULL/);
 assert.match(sql,/FOREIGN KEY\(job_id\) REFERENCES customer_agent_jobs\(id\) ON DELETE CASCADE/);
 assert.match(sql,/review_status IN \('draft','accepted','rejected'\)/);
 assert.match(sql,/customer_agent_assets_workspace_idx/);
});

test("guest intelligence asset migration is isolated, typed and expiring",async()=>{
 const sql=await readFile(new URL("../schema/0022_guest_intelligence_assets.sql",import.meta.url),"utf8");
 assert.match(sql,/guest_intelligence_sessions/);
 assert.match(sql,/guest_operational_assets/);
 assert.match(sql,/guest_session_id TEXT NOT NULL REFERENCES guest_intelligence_sessions\(id\) ON DELETE CASCADE/);
 assert.match(sql,/customer_id TEXT/);
 assert.match(sql,/contract_id TEXT/);
 assert.match(sql,/renewal_date TEXT/);
 assert.match(sql,/contract_value REAL/);
 assert.match(sql,/verification_status TEXT NOT NULL DEFAULT 'unverified'/);
 assert.match(sql,/expires_at TEXT NOT NULL/);
});

test("agent recovery migration stores tenant-scoped snapshots, leases and verified checkpoints",async()=>{
 const sql=await readFile(new URL("../schema/0023_agent_recovery_checkpoints.sql",import.meta.url),"utf8");
 assert.match(sql,/customer_agent_job_state/);
 assert.match(sql,/snapshot_json TEXT NOT NULL/);
 assert.match(sql,/plan_json TEXT NOT NULL/);
 assert.match(sql,/lease_token TEXT NOT NULL/);
 assert.match(sql,/heartbeat_at TEXT NOT NULL/);
 assert.match(sql,/customer_agent_task_checkpoints/);
 assert.match(sql,/status IN \('queued','running','succeeded','failed','blocked'\)/);
 assert.match(sql,/PRIMARY KEY\(job_id,task_id\)/);
});
