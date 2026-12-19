import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
const build = await readFile(new URL("../scripts/build-worker.mjs", import.meta.url), "utf8");
const monitor = await readFile(new URL("../.github/workflows/production-monitor.yml", import.meta.url), "utf8");

test("Control & Assurance is presented as an integrated NODUS capability", () => {
  assert.match(workspace, /NODUS Control &amp; Assurance governs proposals/);
  assert.match(workspace, /Proposals assessed by NODUS will appear here/);
  assert.match(workspace, /NODUS policy saved/);
  assert.doesNotMatch(workspace, /Aurelis governs proposals|Aurelis evaluates proposals|Proposals assessed by Aurelis/);
});

test("the authenticated control workspace remains reachable in the Pages Worker", () => {
  assert.match(build, /"\/control":"workspace\.html"/);
  assert.match(workspace, /if\(path==="\/control"\)markup=await controlPage\(\)/);
  assert.match(workspace, /await wireAurelisControl\(\)/);
});

test("production smoke monitor checks the coordinated intelligence workbench", () => {
  assert.match(monitor, /fetch_page "\/work" \/tmp\/nodus-monitor\/work\.html/);
  assert.match(monitor, /NODUS \/ WEBSITE INTELLIGENCE/);
  assert.match(monitor, /guestSessionAssetPersistence/);
  assert.match(monitor, /guestSessionAssetPersistence/);
  assert.match(monitor, /publicGuestWorkbench/);
});

test("governance mutations remain server-authorised and execution remains explicit", () => {
  assert.match(workspace, /sb\.rpc\("assess_aurelis_action"/);
  assert.match(workspace, /sb\.rpc\("execute_aurelis_internal_task"/);
  assert.match(workspace, /if\(!window\.confirm\(confirmation\)\)return/);
});
