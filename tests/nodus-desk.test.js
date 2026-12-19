import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("Vishn AI Operations Desk invokes the evidence-led operating cycle and renders reviewable work products", async () => {
  const html = await readFile(new URL("../customer-sales.html", import.meta.url), "utf8");
  const js = await readFile(new URL("../nodus-desk.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../nodus-desk.css", import.meta.url), "utf8");
  const builder = await readFile(new URL("../scripts/build-worker.mjs", import.meta.url), "utf8");

  assert.ok(html.includes("nodus-desk.css"));
  assert.ok(html.includes("nodus-desk.js"));
  assert.ok(js.includes("nodus_customer_token"));
  assert.ok(builder.includes('"nodus-desk.css"'));
  assert.ok(builder.includes('"nodus-desk.js"'));
  assert.ok(js.includes("/api/customer/sales/leads"));
  assert.ok(js.includes("/api/customer/sales/tasks"));
  assert.ok(js.includes("/api/customer/sales/agent/operate"));
  assert.ok(js.includes("/api/customer/sales/agent/assets"));
  assert.ok(js.includes("data.completed_workstreams"));
  assert.ok(js.includes("detail.assets"));
  assert.ok(js.includes("Run Vishn AI operating cycle"));
  assert.ok(js.includes("Accept draft"));
  assert.ok(js.includes("Conversation history is not saved"));
  assert.ok(js.includes("does not generate customer messages or change external systems"));
  assert.ok(js.includes("run nodus|operating cycle|workstream"));
  assert.doesNotMatch(js,/sales_enablement|follow_up_draft|four specialist agents/);
  assert.ok(js.includes("does not combine unlike currencies"));
  assert.doesNotMatch(js, /Northstar|Meridian|84K/);
  assert.ok(css.includes(".nodus-sidebar"));
  assert.ok(css.includes(".nodus-chat-composer"));
  assert.ok(css.includes(".nodus-chat-asset"));
  assert.ok(css.includes("@media(max-width:700px)"));
  new Script(js, { filename: "nodus-desk.js" });
});
