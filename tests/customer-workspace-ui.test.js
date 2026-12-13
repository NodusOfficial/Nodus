import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("customer workspace exposes persistent section navigation and command search", async () => {
  const html = await readFile(new URL("../customer-sales.html", import.meta.url), "utf8");
  const js = await readFile(new URL("../customer-workspace-ui.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../customer-workspace.css", import.meta.url), "utf8");
  assert.match(html, /customer-workspace-ui\\.js/);
  assert.match(js, /Workspace sections/);
  assert.match(js, /IntersectionObserver/);
  assert.match(js, /event\\.metaKey/);
  assert.match(js, /Run revenue review/);
  assert.match(js, /Refresh pipeline/);
  assert.match(css, /workspace-command-dialog/);
  assert.match(css, /prefers-reduced-motion/);
  new Script(js, { filename: "customer-workspace-ui.js" });
});
