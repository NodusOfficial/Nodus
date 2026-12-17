import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../supabase/migrations/20261217161505_aurelis_control_plane.sql", import.meta.url), "utf8");

test("all Aurelis data tables enable RLS and expose member-read policies", () => {
  for (const table of ["aurelis_control_policies","aurelis_action_proposals","aurelis_control_events"]) {
    assert.match(sql, new RegExp("alter table public\\."+table+" enable row level security", "i"));
    assert.match(sql, new RegExp("on public\\."+table+" for select to authenticated", "i"));
  }
});

test("control RPCs use invoker wrappers and explicit authenticated grants", () => {
  for (const name of ["get_aurelis_control_snapshot","update_aurelis_control_policy","assess_aurelis_action"]) {
    assert.match(sql, new RegExp("function public\\."+name+"\\(", "i"));
    assert.match(sql, new RegExp("returns jsonb language sql security invoker", "i"));
    assert.match(sql, new RegExp("grant execute on function public\\."+name, "i"));
  }
});

test("default policy is fail-closed and unknown actions remain L3", () => {
  assert.match(sql, /pause_all boolean not null default true/i);
  assert.match(sql, /else 'L3'/i);
  assert.match(sql, /private\.is_org_admin\(p_organization_id\)/i);
  assert.match(sql, /private\.is_org_editor\(p_organization_id\)/i);
});

test("assessments are idempotent and never claim execution", () => {
  assert.match(sql, /unique \(organization_id, idempotency_key\)/i);
  assert.match(sql, /on conflict \(organization_id, idempotency_key\) do nothing/i);
  assert.match(sql, /execution_status text not null default 'not_executed'/i);
  assert.match(sql, /'execution_status', 'not_executed'/i);
});

test("the generated Worker serves the Aurelis control workspace route", async () => {
  const buildScript = await readFile(new URL("../scripts/build-worker.mjs", import.meta.url), "utf8");
  assert.match(buildScript, /"\/control":"workspace\.html"/);
});


test("Aurelis foreign-key index migration matches the applied database history", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261217161612_aurelis_control_foreign_key_indexes.sql", import.meta.url), "utf8");
  for (const name of ["aurelis_control_policies_updated_by_idx","aurelis_action_proposals_created_by_idx","aurelis_control_events_actor_user_id_idx"]) {
    assert.ok(migration.includes(name), name);
  }
});

test("browser-facing roles lose table maintenance privileges", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261217161810_revoke_public_table_maintenance_privileges.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN"));
  assert.ok(migration.includes("ALTER DEFAULT PRIVILEGES FOR ROLE postgres"));
  assert.ok(migration.includes("FROM PUBLIC, anon, authenticated"));
});

test("L2 budget assessments lock the organization policy row before counting", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261217161924_serialize_aurelis_l2_assessment_budget.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("for update;"));
  assert.ok(migration.includes("from public.aurelis_control_policies"));
});

test("only an explicitly approved L1 task proposal can execute", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261217162244_aurelis_internal_task_executor.sql", import.meta.url), "utf8");
  assert.match(migration, /private\.is_org_admin\(p_organization_id\)/i);
  assert.match(migration, /v_proposal\.action_type <> 'task\.create' or v_proposal\.autonomy_tier <> 'L1'/i);
  assert.match(migration, /if v_pause_all or v_proposal\.action_type = any/i);
  assert.match(migration, /insert into public\.tasks\(organization_id,title,description,status,priority\)/i);
  assert.match(migration, /'action_executed'/i);
  assert.match(migration, /idempotent_replay/i);
  assert.match(migration, /execute_aurelis_internal_task/);
});
test("workspace exposes explicit admin approval for the internal task executor", async () => {
  const workspace = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
  assert.match(workspace, /data-aurelis-execute/);
  assert.match(workspace, /sb\.rpc\("execute_aurelis_internal_task"/);
  assert.match(workspace, /window\.confirm\("Approve and create this internal task\?"/);
});


test("only an explicitly approved L1 task proposal can execute", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261217162244_aurelis_internal_task_executor.sql", import.meta.url), "utf8");
  for (const token of ["private.is_org_admin(p_organization_id)", "v_proposal.action_type <> 'task.create'", "v_proposal.autonomy_tier <> 'L1'", "insert into public.tasks", "'action_executed'", "idempotent_replay"]) {
    assert.ok(migration.includes(token), token);
  }
});

test("task execution locks the current policy and returns a safe execution preview", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261217162646_aurelis_task_execution_policy_lock_and_preview.sql", import.meta.url), "utf8");
  assert.ok(migration.includes("for update;"));
  assert.ok(migration.includes("'execution_preview'"));
  assert.ok(migration.includes("action_payload->>'description'"));
});

test("workspace shows the exact internal task preview and detailed admin confirmation", async () => {
  const workspace = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
  assert.ok(workspace.includes("data-task-description"));
  assert.ok(workspace.includes("Evidence status:"));
  assert.ok(workspace.includes('Description: "+description'));
  assert.ok(workspace.includes("This creates an internal task only"));
});
