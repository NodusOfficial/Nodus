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


test("public source observation and provenance-bound business memory migrations are tenant-scoped", async () => {
  const sources = await readFile(new URL("../schema/0023_public_source_observations.sql", import.meta.url), "utf8");
  const memory = await readFile(new URL("../schema/0024_source_asserted_business_memory.sql", import.meta.url), "utf8");
  assert.match(sources, /customer_intelligence_sources/);
  assert.match(sources, /customer_intelligence_observations/);
  assert.match(sources, /workspace_id TEXT NOT NULL REFERENCES customer_workspaces\(id\) ON DELETE CASCADE/);
  assert.match(memory, /customer_intelligence_memory/);
  assert.match(memory, /source_observation_id TEXT NOT NULL REFERENCES customer_intelligence_observations/);
  assert.match(memory, /epistemic_status IN \('source_asserted','verified','disputed','superseded','stale'\)/);
  assert.match(memory, /UNIQUE\(workspace_id,memory_key\)/);
});


test("improvement control plane is tenant-scoped and approval-gated", async () => {
  const sql = await readFile(new URL("../schema/0025_improvement_control_plane.sql", import.meta.url), "utf8");
  assert.match(sql, /customer_improvement_signals/);
  assert.match(sql, /customer_improvement_proposals/);
  assert.match(sql, /customer_improvement_evaluations/);
  assert.match(sql, /workspace_id TEXT NOT NULL REFERENCES customer_workspaces\(id\) ON DELETE CASCADE/);
  assert.match(sql, /approval_status IN \('proposed','approved','rejected','testing','validated','failed','rolled_back'\)/);
  assert.match(sql, /UNIQUE\(workspace_id,proposal_key\)/);
  assert.match(sql, /FOREIGN KEY\(workspace_id,signal_id\) REFERENCES customer_improvement_signals\(workspace_id,id\)/);
  assert.match(sql, /FOREIGN KEY\(workspace_id,proposal_id\) REFERENCES customer_improvement_proposals\(workspace_id,id\)/);
});
