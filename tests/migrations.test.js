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


test("NODUS asset provenance migration accepts current onboarding values and records immutable versions", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216000000_asset_provenance_and_onboarding_compatibility.sql", import.meta.url), "utf8");
  assert.match(migration, /software_agency/);
  assert.match(migration, /recruitment_firm/);
  assert.match(migration, /consultancy/);
  assert.match(migration, /b2b_saas/);
  assert.match(migration, /create table if not exists public\.operational_asset_versions/i);
  assert.match(migration, /create table if not exists public\.operational_asset_verifications/i);
  assert.match(migration, /operational_asset_version_capture/);
  assert.match(migration, /private\.is_org_member\(organization_id\)/);
});

test("asset verification RPC uses invoker privileges and narrow column grants", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216000001_invoker_asset_verification.sql", import.meta.url), "utf8");
  assert.match(migration, /security invoker/i);
  assert.match(migration, /grant update \(last_verified_at,last_verified_by\)/i);
  assert.match(migration, /members add operational asset verifications/);
  assert.doesNotMatch(migration, /security definer/i);
});


test("workspace roles are enforced in RLS and intelligence entry points", async () => {
  const roles = await readFile(new URL("../supabase/migrations/20261216000002_role_based_permissions_and_audit.sql", import.meta.url), "utf8");
  const rpcs = await readFile(new URL("../supabase/migrations/20261216000003_enforce_roles_in_intelligence_rpcs.sql", import.meta.url), "utf8");
  const workspace = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
  assert.match(roles, /private\.is_org_admin/);
  assert.match(roles, /private\.is_org_editor/);
  assert.match(roles, /admins delete commitments/);
  assert.match(roles, /members read /);
  assert.match(roles, /nodus_capture_recommendations/);
  assert.match(rpcs, /not private\.is_org_editor/);
  assert.match(workspace, /Viewer access/);
  assert.match(workspace, /state\.role==="viewer"/);
});


test("measurable learning migration records outcomes, calibrates confidence and scores assets", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216010000_measurable_learning_loop.sql", import.meta.url), "utf8");
  assert.match(migration, /expected_outcome text/);
  assert.match(migration, /predicted_impact numeric/);
  assert.match(migration, /prediction_correct boolean/);
  assert.match(migration, /enrich_recommendation_learning_context/);
  assert.match(migration, /independent_contradiction_check/);
  assert.match(migration, /recommendation_outcomes_one_scored_prediction_idx/);
  assert.match(migration, /distinct on \(organization_id,recommendation_id\)/i);
  assert.match(migration, /outcome_evidence jsonb/);
  assert.match(migration, /record_recommendation_observation/);
  assert.match(migration, /score_recommendation_prediction/);
  assert.match(migration, /grant select,insert on public\.recommendation_feedback to authenticated/i);
  assert.match(migration, /members update recommendation prediction scores/);
  assert.match(migration, /grant update \(prediction_correct,actual_impact,outcome_evidence,outcome_observed_at\)/i);
  assert.match(migration, /calibrate_recommendation_confidence/);
  assert.match(migration, /run_monthly_recommendation_calibration/);
  assert.match(migration, /nodus-monthly-calibration/);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /operational_asset_performance/);
  assert.match(migration, /0\.4\*coalesce\(u\.usage_score,0\)\+0\.4\*f\.outcome_score\+0\.2\*f\.user_feedback_score/);
});

test("calibration aggregate writes are restricted behind the admin-checked definer RPC", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216132032_admin_only_calibration_executor.sql", import.meta.url), "utf8");
  assert.match(migration, /alter function public\.calibrate_recommendation_confidence\(uuid,date,date\) security definer/i);
  assert.match(migration, /set search_path = public, private/i);
  assert.match(migration, /grant execute on function public\.calibrate_recommendation_confidence\(uuid,date,date\) to authenticated/i);
  assert.doesNotMatch(migration, /grant insert on public\.recommendation_calibration_runs/i);
});

test("recommendation cards expose outcome and all three evidence states without overstating verification", async () => {
  const workspace = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
  assert.match(workspace, /Expected outcome/);
  assert.match(workspace, /Supporting evidence/);
  assert.match(workspace, /Contradicting evidence/);
  assert.match(workspace, /Missing evidence/);
  assert.match(workspace, /independent sources were not queried/);
});

test("calibration applies after recommendation dimensions are enriched", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216150000_operational_briefings_and_calibration_order.sql", import.meta.url), "utf8");
  assert.match(migration, /drop trigger if exists apply_recommendation_calibration/i);
  assert.match(migration, /create trigger zz_apply_recommendation_calibration/i);
  assert.match(migration, /before insert on public\.recommendations/i);
});

test("daily and weekly briefings are persisted from organization-scoped source records", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216150000_operational_briefings_and_calibration_order.sql", import.meta.url), "utf8");
  for (const phrase of ["what_changed","what_improved","what_worsened","needs_attention","opportunities_emerged","outcomes_occurred","missed_deadlines","risks_increased","verified_value_by_currency","what_should_change"]) {
    assert.ok(migration.includes(phrase), "briefing missing " + phrase);
  }
  assert.match(migration, /private\.refresh_operational_briefings/);
  assert.match(migration, /nodus-daily-briefing/);
  assert.match(migration, /private\.is_org_member\(organization_id\)/);
  assert.match(migration, /verification_status='verified'/);
});
test("asset performance includes observed views and weighted interactions", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216152000_asset_usage_and_outcome_capture.sql", import.meta.url), "utf8");
  assert.match(migration, /event_type='viewed'/);
  assert.match(migration, /count\(\*\) filter\(where event_type in \('used','action_taken','shared','exported'\)\)\*15/);
  assert.match(migration, /0\.4\*coalesce\(u\.usage_score,0\)\+0\.4\*f\.outcome_score\+0\.2\*f\.user_feedback_score/);
});

test("public calibration RPC is unavailable to customer API roles", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216153000_restrict_public_calibration_rpc.sql", import.meta.url), "utf8");
  assert.match(migration, /revoke all on function public\.calibrate_recommendation_confidence/);
  assert.match(migration, /from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.calibrate_recommendation_confidence/);
  assert.match(migration, /to service_role/);
});

test("priority learning uses unique latest feedback and scored outcomes with a minimum sample", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216154000_outcome_weighted_priority_learning.sql", import.meta.url), "utf8");
  assert.match(migration, /select distinct on \(f\.recommendation_id\)/);
  assert.match(migration, /select distinct on \(o\.recommendation_id\)/);
  assert.match(migration, /o\.prediction_correct is not null/);
  assert.match(migration, /v_feedback_count<5/);
  assert.match(migration, /feedback_minimum_sample',5/);
  assert.match(migration, /greatest\(0,least\(100,v_finding\.base_score \+ v_feedback::integer\)\)/);
  assert.doesNotMatch(migration, /sum\(case f\.feedback_status/);
});

test("RLS policies cache auth identity and remove redundant permissive policies and indexes", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261216155000_rls_policy_performance_cleanup.sql", import.meta.url), "utf8");
  assert.match(migration, /actor_user_id=\(select auth\.uid\(\)\)/);
  assert.match(migration, /created_by=\(select auth\.uid\(\)\)/);
  assert.match(migration, /drop policy if exists "admins manage integration connections"/);
  assert.match(migration, /admins create integration connections/);
  assert.match(migration, /drop policy if exists "admins manage settings"/);
  assert.match(migration, /admins create settings/);
  assert.match(migration, /drop policy if exists "members update operational asset verification fields"/);
  assert.match(migration, /drop index if exists public\.operations_feed_org_published_idx/);
});
