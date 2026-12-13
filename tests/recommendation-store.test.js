import test from "node:test";
import assert from "node:assert/strict";
import { persistRecommendations } from "../engine/recommendation-store.js";

function fakeDb(existing) {
  const batched = [];
  return {
    batched,
    prepare(sql) { return { sql, values: [], bind(...values) { this.values = values; return this; }, async all() { return { results: existing }; } }; },
    async batch(statements) { batched.push(...statements); return statements.map(() => ({ success: true })); }
  };
}
const finding = fingerprint => ({fingerprint,category:"overdue_work",source_type:"task",source_id:"task-1",title:"Task overdue",rationale:"The due date passed.",next_action:"Review the task.",priority_score:80,evidence:[{entity_type:"task",entity_id:"task-1",field:"status",value:"open"}]});
test("refreshes current recommendations and closes stale open findings", async () => {
  const db = fakeDb([{id:"old-1",fingerprint:"stale"},{id:"keep-1",fingerprint:"current"}]);
  const result = await persistRecommendations(db,"workspace-1",[finding("current")],"2026-12-13T12:00:00.000Z");
  assert.deepEqual(result,{refreshed:1,staleClosed:1});
  assert.equal(db.batched.length,2);
  assert.match(db.batched[0].sql,/INSERT INTO nodus_recommendations/);
  assert.match(db.batched[1].sql,/status=\'dismissed\'/);
});
test("clears stale findings when a run produces no current recommendations", async () => {
  const db = fakeDb([{id:"old-1",fingerprint:"stale"}]);
  const result = await persistRecommendations(db,"workspace-1",[],"2026-12-13T12:00:00.000Z");
  assert.deepEqual(result,{refreshed:0,staleClosed:1});
  assert.equal(db.batched.length,1);
});
