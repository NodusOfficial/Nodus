import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("customer workspace exposes persistent section navigation and command search", async () => {
  const html = await readFile(new URL("../customer-sales.html", import.meta.url), "utf8");
  const js = await readFile(new URL("../customer-workspace-ui.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../customer-workspace.css", import.meta.url), "utf8");
  assert.match(html, /customer-workspace-ui\.js/);
  assert.match(js, /Workspace sections/);
  assert.match(js, /IntersectionObserver/);
  assert.match(js, /event\.metaKey/);
  assert.match(js, /Run revenue review/);
  assert.match(js, /Refresh pipeline/);
  assert.match(css, /workspace-command-dialog/);
  assert.match(css, /prefers-reduced-motion/);
  new Script(js, { filename: "customer-workspace-ui.js" });
});


test("pipeline workspace provides searchable stage and follow-up filters", async () => {
  const js = await readFile(new URL("../customer-workspace-ui.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../customer-workspace.css", import.meta.url), "utf8");
  assert.match(js, /Search opportunities/);
  assert.match(js, /Filter by sales stage/);
  assert.match(js, /Filter by follow-up date/);
  assert.match(js, /Showing .* opportunities/);
  assert.match(js, /MutationObserver/);
  assert.match(css, /pipeline-filterbar/);
  new Script(js, { filename: "customer-workspace-ui.js" });
});


test("commercial outcome capture uses retry-stable idempotency and safe rendering", async () => {
  const html = await readFile(new URL("../customer-sales.html", import.meta.url), "utf8");
  assert.match(html, /id="outcome-form"/);
  assert.match(html, /Record a commercial outcome/);
  assert.match(html, /function outcomeIdempotencyKey\(payload\)/);
  assert.match(html, /payload\.idempotency_key=outcomeIdempotencyKey\(payload\)/);
  assert.match(html, /operator-reported feedback/);
  assert.match(html, /not independently verified/);
  assert.match(html, /note\.textContent=x\.evidence_note/);
});


test("customer sales workspace exposes the Vishn AI operating cycle and source-linked asset review",async()=>{
 const html=await readFile(new URL("../customer-sales.html",import.meta.url),"utf8");
 assert.match(html,/id="specialist-team-panel"/);
 assert.match(html,/Vishn AI OPERATING SYSTEM \/ EVIDENCE-SELECTED WORKSTREAMS/);
 assert.match(html,/id="run-specialists"/);
 assert.match(html,/\/api\/customer\/sales\/agent\/operate/);
 assert.match(html,/\/api\/customer\/sales\/agent\/assets/);
 assert.match(html,/Accept draft/);
 assert.match(html,/Copy asset/);
 assert.match(html,/All assets require operator review/);
 new Script(html.match(/<script>([\s\S]*?)<\/script>/)?.[1]||"",{filename:"customer-sales-inline.js"});
});
