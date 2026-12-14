import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("NODUS Operations Desk delegates to specialist agents and renders reviewable deliverables", async () => {
  const html = await readFile(new URL("../customer-sales.html", import.meta.url), "utf8");
  const js = await readFile(new URL("../nodus-desk.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../nodus-desk.css", import.meta.url), "utf8");
  const builder = await readFile(new URL("../scripts/build-worker.mjs", import.meta.url), "utf8");

  assert.match(html, /nodus-desk\\.css/);
  assert.match(html, /nodus-desk\\.js/);
  assert.match(js, /nodus_customer_token/);
  assert.ok(builder.includes('"nodus-desk.css"'));
  assert.ok(builder.includes('"nodus-desk.js"'));
  assert.match(js, /\\/api\\/customer\\/sales\\/leads/);
  assert.match(js, /\\/api\\/customer\\/sales\\/tasks/);
  assert.match(js, /\\/api\\/customer\\/sales\\/agent\\/orchestrate/);
  assert.match(js, /\\/api\\/customer\\/sales\\/agent\\/assets/);
  assert.match(js, /JSON\\.stringify\\(\\{objective\\}\\)/);
  assert.match(js, /data\\.completed_agents/);
  assert.match(js, /detail\\.assets/);
  assert.match(js, /Run the specialist team/);
  assert.match(js, /Accept draft/);
  assert.match(js, /Conversation history is not saved/);
  assert.match(js, /does not perform external customer communications/);
  assert.match(js, /does not combine unlike currencies/);
  assert.doesNotMatch(js, /Northstar|Meridian|84K/);
  assert.match(css, /\\.nodus-sidebar/);
  assert.match(css, /\\.nodus-chat-composer/);
  assert.match(css, /\\.nodus-chat-asset/);
  assert.match(css, /@media\\(max-width:700px\\)/);
  new Script(js, { filename: "nodus-desk.js" });
});
