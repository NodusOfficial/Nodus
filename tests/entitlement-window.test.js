import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("all customer entitlement gates enforce start and end timestamps", async () => {
  const worker = await readFile(new URL("../_worker.js", import.meta.url), "utf8");
  const queries = [...worker.matchAll(/"(SELECT[^"]*customer_entitlements[^"]*)"/g)]
    .map((match) => match[1])
    .filter((query) => query.includes("status='active'") || query.includes("JOIN customer_entitlements"));
  assert.equal(queries.length, 6);
  for (const query of queries) {
    assert.match(query, /starts_at<=\?/);
    assert.match(query, /ends_at>\?/);
  }
  const scheduler = await readFile(new URL("../workers/sales-agent.js", import.meta.url), "utf8");
  assert.match(scheduler, /e\.starts_at<=\?/);
});
