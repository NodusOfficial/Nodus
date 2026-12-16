import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("customer workspace reads existing daily and weekly operational briefings", async () => {
  const ui = await read("../workspace.js");
  const html = await read("../workspace.html");
  const build = await read("../scripts/build-worker.mjs");
  assert.ok(ui.includes("async function reportsPage()"));
  assert.ok(ui.includes('from("operational_briefings")'));
  assert.ok(ui.includes('path==="/reports"'));
  assert.ok(ui.includes("what_changed"));
  assert.ok(ui.includes("outcomes_occurred"));
  assert.ok(html.includes('data-route="/reports"'));
  assert.ok(build.includes('"/reports":"workspace.html"'));
});
