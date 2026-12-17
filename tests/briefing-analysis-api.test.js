import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

const originalFetch = globalThis.fetch;
const briefing = {
  id: "11111111-1111-4111-8111-111111111111",
  organization_id: "22222222-2222-4222-8222-222222222222",
  period_type: "daily",
  period_start: "2026-12-16",
  period_end: "2026-12-17",
  generated_at: "2026-12-17T02:15:00.000Z",
  content: {
    what_changed: [{ id: "33333333-3333-4333-8333-333333333333", event_type: "commitment_updated" }],
    missed_deadlines: [{ id: "44444444-4444-4444-8444-444444444444", title: "Proposal due" }],
    coverage: { events: 1, commitments: 1, tasks: 0, opportunities: 0 }
  },
  source_refs: { tables: ["events", "commitments"] }
};

function mockSupabase({ cached = [], insertStatus = 201 } = {}) {
  const calls = [];
  globalThis.fetch = async (input, init={}) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    if (url.pathname === "/auth/v1/user") return Response.json({ id: "55555555-5555-4555-8555-555555555555" });
    if (url.pathname === "/rest/v1/operational_briefings") return Response.json([briefing]);
    if (url.pathname === "/rest/v1/operational_briefing_analyses" && init.method === "POST") {
      if (insertStatus !== 201) return Response.json({ message: "insert failed" }, { status: insertStatus });
      return Response.json([{
        id: "66666666-6666-4666-8666-666666666666",
        analysis_version: "1.0.0",
        model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
        analysis: JSON.parse(init.body).analysis,
        source_refs: JSON.parse(init.body).source_refs,
        created_at: "2026-12-17T12:00:00.000Z"
      }]);
    }
    if (url.pathname === "/rest/v1/operational_briefing_analyses") return Response.json(cached);
    return Response.json({ message: "unexpected request" }, { status: 404 });
  };
  return calls;
}

test("authenticated briefing analysis persists only source-constrained AI output", async () => {
  const calls = mockSupabase();
  const env = { AI: { run: async () => ({ response: JSON.stringify({
    executive_summary: "A commitment deadline was missed.",
    summary_source_ids: ["44444444-4444-4444-8444-444444444444"],
    priorities: [{
      finding: "Proposal deadline missed",
      why_it_matters: "The recorded obligation is overdue.",
      recommended_next_step: "Confirm the owner and revised date.",
      source_ids: ["44444444-4444-4444-8444-444444444444"]
    }],
    patterns: [],
    uncertainties: []
  }) }) } };
  const request = new Request("https://nodus-official.pages.dev/api/briefings/analyse", {
    method: "POST",
    headers: { Authorization: "Bearer test-access-token", "Content-Type": "application/json" },
    body: JSON.stringify({ briefing_id: briefing.id })
  });
  try {
    const response = await worker.fetch(request, env);
    const body = await response.json();
    assert.equal(response.status, 201, JSON.stringify(body));
    assert.equal(body.ok, true);
    assert.equal(body.analysis_record.analysis.review_status, "requires_human_review");
    assert.deepEqual(body.analysis_record.source_refs, ["44444444-4444-4444-8444-444444444444"]);
    const insert = calls.find(x => x.url.pathname === "/rest/v1/operational_briefing_analyses" && x.init.method === "POST");
    assert.ok(insert);
    assert.equal(JSON.parse(insert.init.body).created_by, "55555555-5555-4555-8555-555555555555");
  } finally { globalThis.fetch = originalFetch; }
});

test("briefing analysis rejects unauthenticated requests before any AI call", async () => {
  let aiCalls = 0;
  const request = new Request("https://nodus-official.pages.dev/api/briefings/analyse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ briefing_id: briefing.id })
  });
  const response = await worker.fetch(request, { AI: { run: async () => { aiCalls++; return {}; } } });
  assert.equal(response.status, 401);
  assert.equal(aiCalls, 0);
});

test("briefing analysis withholds output when the model cites fabricated source ids", async () => {
  mockSupabase();
  let aiCalls = 0;
  const request = new Request("https://nodus-official.pages.dev/api/briefings/analyse", {
    method: "POST",
    headers: { Authorization: "Bearer test-access-token", "Content-Type": "application/json" },
    body: JSON.stringify({ briefing_id: briefing.id })
  });
  try {
    const response = await worker.fetch(request, { AI: { run: async () => {
      aiCalls++;
      return { response: JSON.stringify({
        executive_summary: "Invented claim.",
        summary_source_ids: ["99999999-9999-4999-8999-999999999999"],
        priorities: [], patterns: [], uncertainties: []
      }) };
    } } });
    assert.equal(response.status, 502);
    assert.equal(aiCalls, 1);
  } finally { globalThis.fetch = originalFetch; }
});

test("briefing analysis returns cached output without another model call", async () => {
  const saved = { id: "66666666-6666-4666-8666-666666666666", analysis: { executive_summary: "Cached" } };
  mockSupabase({ cached: [saved] });
  let aiCalls = 0;
  const request = new Request("https://nodus-official.pages.dev/api/briefings/analyse", {
    method: "POST",
    headers: { Authorization: "Bearer test-access-token", "Content-Type": "application/json" },
    body: JSON.stringify({ briefing_id: briefing.id })
  });
  try {
    const response = await worker.fetch(request, { AI: { run: async () => { aiCalls++; return {}; } } });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.cached, true);
    assert.equal(body.analysis_record.id, saved.id);
    assert.equal(aiCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});
