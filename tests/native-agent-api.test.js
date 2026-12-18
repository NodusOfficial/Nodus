import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

const token = "founder-test-token";
const lead = {
  id: "lead-001",
  name: "Mira Rao",
  company: "Northstar Retail",
  status: "proposal",
  deal_value: 12000,
  currency: "INR",
  next_follow_up_at: "2026-12-17T09:00:00.000Z",
  last_contacted_at: "2026-12-09T09:00:00.000Z",
  next_action: null,
  created_at: "2026-12-01T09:00:00.000Z"
};

function database() {
  const writes = [];
  return {
    writes,
    prepare(sql) {
      return {
        values: [],
        bind(...values) { this.values = values; return this; },
        async all() {
          if (sql.includes("FROM leads")) return { results: [lead] };
          if (sql.includes("FROM lead_activities")) return { results: [] };
          if (sql.includes("FROM business_memory")) return { results: [{ memory_key: "review_policy", memory_value: "Evidence first" }] };
          return { results: [] };
        },
        async first() { return null; },
        async run() { writes.push({ sql, values: this.values }); return { success: true, meta: { changes: 1 } }; }
      };
    }
  };
}

function request(path, body) {
  return new Request("https://nodus.example" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("founder pipeline endpoint requires a structured operation, not freeform chat", async () => {
  const db = database();
  const response = await worker.fetch(request("/api/agent", { question: "What should I do?" }), {
    LEADS_DB: db, NODUS_ADMIN_TOKEN: token
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.error, /not a freeform chat endpoint/i);
});

test("founder pipeline review runs without an external model binding", async () => {
  const db = database();
  const response = await worker.fetch(request("/api/agent", { operation: "pipeline_review" }), {
    LEADS_DB: db, NODUS_ADMIN_TOKEN: token
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.mode, "native_deterministic");
  assert.equal(body.engine, "NODUS Native Deterministic Intelligence");
  assert.ok(body.review.proposals.length > 0);
  assert.ok(body.review.proposals[0].evidence.length > 0);
});

test("sales review combines native pipeline evidence and portfolio ranking", async () => {
  const db = database();
  const response = await worker.fetch(request("/api/agent/sales", { instruction: "Review the current pipeline" }), {
    LEADS_DB: db, NODUS_ADMIN_TOKEN: token
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.mode, "native_deterministic");
  assert.ok(body.report.follow_up_queue.length > 0);
  assert.ok(body.report.decision_intelligence.ranked_options.length > 0);
  assert.match(body.execution_boundary, /No customer messages/);
  assert.equal(db.writes.length, 1);
});

test("business planning uses the native 12-step decision pipeline and records approval state", async () => {
  const db = database();
  const response = await worker.fetch(request("/api/agent/plan", {
    objective: "Review overdue proposal follow-ups",
    context: "Use only recorded workspace evidence."
  }), { LEADS_DB: db, NODUS_ADMIN_TOKEN: token });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.mode, "native_deterministic");
  assert.equal(body.status, "waiting_approval");
  assert.ok(Array.isArray(body.plan.trace));
  assert.ok(body.plan.trace.some(step => step.step === "gather_evidence"));
  assert.match(body.execution, /No external actions were executed/);
  assert.equal(db.writes.length, 1);
});
