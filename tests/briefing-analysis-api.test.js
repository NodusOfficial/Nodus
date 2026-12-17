import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("legacy model-based briefing analysis is retired", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/briefings/analyse", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ briefing_id: "00000000-0000-0000-0000-000000000000" })
  }), {});
  assert.equal(response.status, 410);
  const data = await response.json();
  assert.equal(data.code, "BRIEFING_MODEL_RETIRED");
  assert.match(data.error, /deterministic operational briefing/i);
});
