import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("operational assets expose provenance, version history, verification and outcome feedback",async()=>{
 const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
 const styles=await readFile(new URL("../workspace.css",import.meta.url),"utf8");
 for(const table of ["operational_asset_versions","operational_asset_verifications","operational_asset_usage_events","operational_asset_performance"])assert.ok(workspace.includes(table),"missing "+table);
 for(const rpc of ["record_operational_asset_feedback","record_operational_asset_verification"])assert.ok(workspace.includes(rpc),"missing "+rpc);
 assert.match(workspace,/data-asset-feedback/);
 assert.match(workspace,/data-asset-verify/);
 assert.match(workspace,/wireAssetVerifications\(\)/);
 assert.match(workspace,/Add an evidence reference when scoring outcome improvement/);
 assert.match(workspace,/invent an aggregate confidence score/);
 assert.match(styles,/\.asset-verify-form/);
 assert.match(styles,/\.asset-history/);
});

test("asset review is wired only after the asset page has rendered",async()=>{
 const workspace=await readFile(new URL("../workspace.js",import.meta.url),"utf8");
 assert.match(workspace,/if\(path===\"\/assets\"\)await wireAssetVerifications\(\)/);
});
