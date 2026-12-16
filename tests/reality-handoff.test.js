import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("visitor preview offers an explicit, same-browser transfer without saving the raw description", async () => {
  const home=await readFile(new URL("../nodus-home.js",import.meta.url),"utf8");
  const access=await readFile(new URL("../access.js",import.meta.url),"utf8");
  const html=await readFile(new URL("../access.html",import.meta.url),"utf8");
  assert.match(home,/sessionStorage\.setItem\(realityHandoffKey,JSON\.stringify\(handoff\)\)/);
  assert.match(home,/assets:latestRealityPreview\.assets/);
  assert.doesNotMatch(home,/business_description:description/);
  assert.match(home,/\/access\?intent=reality/);
  assert.match(access,/realityIntent\?"\/feed\?intent=reality"/);
  assert.match(html,/New workspaces begin after sign-in/);
});

test("workspace imports the visitor handoff as five unverified, versioned assets", async () => {
  const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
  const migration=await readFile(new URL("../supabase/migrations/20261216150000_import_visitor_reality_preview.sql",import.meta.url),"utf8");
  assert.match(workspace,/import_visitor_reality_preview/);
  assert.match(workspace,/target_org_id/);
  assert.match(workspace,/suggested_business_type/);
  assert.match(migration,/security invoker/i);
  assert.match(migration,/private\.is_org_editor/);
  assert.match(migration,/pg_advisory_xact_lock/);
  for(const type of ["COMMITMENT_MAP","EXECUTION_QUEUE","RISK_REGISTER","OUTCOME_LEDGER","OPERATIONAL_MEMORY"])assert.ok(migration.includes(type));
  assert.match(migration,/visitor_supplied_unverified/);
  assert.match(migration,/v_deadline_at,'open',''/);
  assert.match(migration,/on conflict\(organization_id,asset_type\) do update/i);
  assert.match(migration,/revoke all on function public\.import_visitor_reality_preview[\s\S]*from public,anon/i);
  assert.match(migration,/grant execute on function public\.import_visitor_reality_preview[\s\S]*to authenticated/i);
});

test("visitor reality handoff is imported only into the newly created target workspace", async () => {
  const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
  assert.match(workspace,/pendingReality\?\.target_org_id===org\.id/);
  assert.match(workspace,/sessionStorage\.removeItem\(realityHandoffKey\)/);
  assert.match(workspace,/Five provisional assets imported/);
});

test("asset library renders provisional visitor structures and source excerpts as first-class records", async () => {
  const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
  assert.match(workspace,/structuredItems=\[\.\.\./);
  assert.match(workspace,/PROVISIONAL · SOURCE-QUOTED · UNVERIFIED/);
  assert.match(workspace,/Structured items/);
  assert.match(workspace,/awaiting_observed_outcomes/);
  assert.match(workspace,/Array\.isArray\(sourceRefs\)/);
});

test("operational asset import grants remain column-scoped and tenant-editor restricted", async () => {
  const migration=await readFile(new URL("../supabase/migrations/20261216152000_editor_asset_import_permissions.sql",import.meta.url),"utf8");
  assert.match(migration,/grant insert \(/i);
  assert.match(migration,/source_refs,created_by,updated_by/i);
  assert.match(migration,/grant update \(/i);
  assert.match(migration,/source_refs,updated_by,updated_at/i);
  assert.match(migration,/private\.is_org_editor\(organization_id\)/);
  assert.match(migration,/editors create operational assets/);
  assert.match(migration,/editors update operational asset content/);
  assert.doesNotMatch(migration,/grant all on public\.operational_assets/i);
});


test("visitor factual fields must be exact substrings of their quoted evidence", async () => {
  const worker=await readFile(new URL("../_worker.js",import.meta.url),"utf8");
  assert.match(worker,/const contains=\(quote,value\)=>typeof value==="string"&&value\.trim\(\)&&quote\.includes\(value\.trim\(\)\)/);
  assert.doesNotMatch(worker,/quote\.toLocaleLowerCase\(\)\.includes\(value\.trim\(\)\.toLocaleLowerCase\(\)\)/);
});

test("visitor-derived interpretations are not mislabeled as visitor-authored facts", async () => {
  const home=await readFile(new URL("../nodus-home.js",import.meta.url),"utf8");
  const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
  assert.match(home,/PROVISIONAL · SOURCE-QUOTED · UNVERIFIED/);
  assert.match(workspace,/PROVISIONAL · SOURCE-QUOTED · UNVERIFIED/);
  assert.doesNotMatch(home,/VISITOR-SUPPLIED · UNVERIFIED/);
  assert.doesNotMatch(workspace,/VISITOR-SUPPLIED · UNVERIFIED/);
});
