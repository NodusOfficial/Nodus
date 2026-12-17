import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../workspace.js", import.meta.url), "utf8");

test("operational briefings remain source-linked and do not invoke an external model", () => {
  assert.ok(workspace.includes("DETERMINISTIC BRIEFING"));
  assert.ok(workspace.includes("saved workspace records and source references"));
  assert.ok(!workspace.includes("data-analyse-briefing"));
  assert.ok(!workspace.includes("/api/briefings/analyse"));
  assert.ok(!workspace.includes("wireBriefingAnalysis"));
});
