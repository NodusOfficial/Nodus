import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function customerDatabase() {
  const queries = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          queries.push({ sql: this.sql, values: this.values });
          if (this.sql.includes("FROM customer_sessions s JOIN customer_accounts")) {
            return {
              account_id: "account-a",
              email: "a@example.com",
              workspace_id: "workspace-a",
              display_name: "Account A",
              company: "Company A",
              workspace_status: "active",
              session_id: "session-a"
            };
          }
          if (this.sql.includes("FROM customer_business_profiles")) return { company:"Northstar Supply", industry:"Wholesale distribution", revenue_model:"B2B recurring supply", target_customers:"Regional retailers", sales_process:"Qualification to proposal", profile_status:"complete" };
          if (this.sql.includes("FROM customer_sales_outcomes WHERE workspace_id=? AND idempotency_key=?")) return { id:"outcome-a", lead_id:"lead-a", outcome_type:"won", recorded_value:12500, currency:"USD", occurred_at:"2026-12-13T12:00:00.000Z", evidence_note:"", verification_status:"operator_recorded" };
          if (this.sql.includes("FROM customer_sales_leads WHERE id=? AND workspace_id=?")) {
            return this.values[0] === "lead-a" && this.values[1] === "workspace-a"
              ? { id: "lead-a", stage: "new" }
              : null;
          }
          return null;
        },
        async all() {
          queries.push({ sql: this.sql, values: this.values });
          if (this.sql.includes("FROM customer_sales_leads WHERE workspace_id=?")) {
            return { results: [{ id: "lead-a", name: "Buyer A" }] };
          }
          if (this.sql.includes("FROM customer_sales_tasks WHERE workspace_id=? AND auto_resolved_at<>''")) return { results: [{ id:"task-resolved-a", title:"Review overdue follow-up", auto_resolved_at:"2026-12-14T00:00:00.000Z", auto_resolution_reason:"condition_no_longer_detected" }] };
          if (this.sql.includes("completion_source='operator_reported'")) return { results: [{ id:"task-completed-a", title:"Review overdue follow-up", completion_result:"resolved", completion_note:"Operator confirmed the follow-up was completed and the next action was recorded.", completed_at:"2026-12-14T12:00:00.000Z", completion_source:"operator_reported" }] };
          if (this.sql.includes("FROM customer_sales_outcomes WHERE workspace_id=?")) return { results: [] };
          if (this.sql.includes("FROM customer_sales_tasks WHERE workspace_id=?")) {
            return { results: [] };
          }
          return { results: [] };
        },
        async run() {
          queries.push({ sql: this.sql, values: this.values });
          return { meta: { changes: 1 } };
        }
      };
      return statement;
    },
    async batch(statements) {
      for (const statement of statements) queries.push({ sql: statement.sql, values: statement.values });
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return { db, queries };
}

const request = (path, options = {}) => new Request("https://nodus.example" + path, {
  ...options,
  headers: { Authorization: "Bearer " + "customer-session-token-".padEnd(48, "x"), ...(options.headers || {}) }
});

test("customer sales reads always use the workspace from the authenticated session", async () => {
  const { db, queries } = customerDatabase();
  const response = await worker.fetch(request("/api/customer/sales/leads"), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "test-admin-token"
  });
  assert.equal(response.status, 200);
  const sessionQuery = queries.find((entry) => entry.sql.includes("FROM customer_sessions s JOIN customer_accounts"));
  assert.match(sessionQuery.sql, /e\.starts_at<=\?/);
  assert.equal(sessionQuery.values.length, 4);
  assert.equal(sessionQuery.values[0], sessionQuery.values[1]);
  assert.equal(sessionQuery.values[1], sessionQuery.values[3]);
  const query = queries.find((entry) => entry.sql.includes("FROM customer_sales_leads WHERE workspace_id=?"));
  assert.deepEqual(query.values, ["workspace-a"]);
});

test("customer cannot update a lead owned by another workspace", async () => {
  const { db, queries } = customerDatabase();
  const response = await worker.fetch(request("/api/customer/sales/leads", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "lead-b", stage: "won", workspace_id: "workspace-b" })
  }), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "test-admin-token"
  });
  assert.equal(response.status, 404);
  const lookup = queries.find((entry) => entry.sql.includes("FROM customer_sales_leads WHERE id=? AND workspace_id=?"));
  assert.deepEqual(lookup.values, ["lead-b", "workspace-a"]);
});


test("customer can set an objective for Central Intelligence within the authenticated workspace", async () => {
  const { db } = customerDatabase();
  const objective = "Find overdue follow-ups and identify the highest-priority revenue risks.";
  const response = await worker.fetch(request("/api/customer/sales/agent/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ objective })
  }), { LEADS_DB: db });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.report.deterministic_review.central_intelligence.objective.text, objective);
  assert.equal(body.report.deterministic_review.central_intelligence.business_context.industry, "Wholesale distribution");
  assert.equal(body.report.deterministic_review.central_intelligence.business_context.profile_status, "complete");
  assert.equal(body.report.deterministic_review.central_intelligence.guardrails.external_communications, false);
});

test("customer Central Intelligence rejects objectives over the configured limit", async () => {
  const { db } = customerDatabase();
  const response = await worker.fetch(request("/api/customer/sales/agent/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ objective: "x".repeat(1201) })
  }), { LEADS_DB: db });
  assert.equal(response.status, 400);
});


test("outcome writes are bound to the authenticated workspace and a tenant-owned lead",async()=>{const{db,queries}=customerDatabase();const r=await worker.fetch(request("/api/customer/sales/outcomes",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({lead_id:"lead-a",outcome_type:"won",recorded_value:12500,currency:"USD",occurred_at:"2026-12-13T12:00:00Z",idempotency_key:"outcome-tenant-a-001"})}),{LEADS_DB:db});assert.equal(r.status,201);assert.equal((await r.json()).outcome.lead_id,"lead-a");assert.deepEqual(queries.find(x=>x.sql.includes("SELECT id FROM customer_sales_leads WHERE id=? AND workspace_id=?")).values,["lead-a","workspace-a"]);assert.equal(queries.find(x=>x.sql.includes("INSERT OR IGNORE INTO customer_sales_outcomes")).values[1],"workspace-a")});
test("outcome writes reject foreign lead IDs and invalid amounts",async()=>{const{db,queries}=customerDatabase();const r=await worker.fetch(request("/api/customer/sales/outcomes",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({lead_id:"lead-b",outcome_type:"won",currency:"USD",occurred_at:"2026-12-13T12:00:00Z",idempotency_key:"outcome-tenant-a-002"})}),{LEADS_DB:db});assert.equal(r.status,404);assert.deepEqual(queries.find(x=>x.sql.includes("SELECT id FROM customer_sales_leads WHERE id=? AND workspace_id=?")).values,["lead-b","workspace-a"]);const bad=await worker.fetch(request("/api/customer/sales/outcomes",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({lead_id:"lead-a",outcome_type:"won",currency:"USD",occurred_at:"2026-12-13T12:00:00Z",idempotency_key:"outcome-tenant-a-003",recorded_value:-2})}),{LEADS_DB:db});assert.equal(bad.status,400)});


test("task completion requires a structured operator-reported outcome and evidence note",async()=>{
 const{db,queries}=customerDatabase();
 const missing=await worker.fetch(request("/api/customer/sales/tasks",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:"task-a",status:"done"})}),{LEADS_DB:db});
 assert.equal(missing.status,400);
 const saved=await worker.fetch(request("/api/customer/sales/tasks",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:"task-a",status:"done",completion_result:"resolved",completion_note:"Operator confirmed the customer follow-up and recorded the agreed next step."})}),{LEADS_DB:db});
 assert.equal(saved.status,200);
 const body=await saved.json();
 assert.equal(body.completion.source,"operator_reported");
 assert.equal(body.completion.result,"resolved");
 const write=queries.find(x=>x.sql.includes("completion_result=?,completion_note=?,completed_at=?,completion_source=?"));
 assert.ok(write);
 assert.equal(write.values[0],"done");
 assert.equal(write.values[2],"resolved");
 assert.equal(write.values[6],"task-a");
 assert.equal(write.values[7],"workspace-a");
});
test("task completion history is workspace-scoped and labels outcomes as operator-reported",async()=>{
 const{db,queries}=customerDatabase();
 const r=await worker.fetch(request("/api/customer/sales/tasks"),{LEADS_DB:db});
 assert.equal(r.status,200);
 const body=await r.json();
 assert.equal(body.completed_tasks[0].id,"task-completed-a");
 assert.equal(body.completed_tasks[0].completion_source,"operator_reported");
 assert.ok(queries.some(x=>x.sql.includes("completion_source='operator_reported'")&&x.values[0]==="workspace-a"));
});
test("customer task history exposes only workspace-scoped automatic resolutions",async()=>{const{db,queries}=customerDatabase();const r=await worker.fetch(request("/api/customer/sales/tasks"),{LEADS_DB:db});assert.equal(r.status,200);const body=await r.json();assert.equal(body.auto_resolved_tasks[0].id,"task-resolved-a");assert.ok(queries.some(q=>q.sql.includes("auto_resolved_at<>''")&&q.values[0]==="workspace-a"))});

test("NODUS operating cycle persists evidence-selected work in the authenticated tenant",async()=>{
 const{db,queries}=customerDatabase();let modelCalls=0;
 const response=await worker.fetch(request("/api/customer/sales/agent/operate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({objective:"Review current pipeline integrity"})}),{
  LEADS_DB:db,
  AI:{async run(){modelCalls++;return{response:JSON.stringify({summary:"Evidence review complete.",findings:[],assets:[]})}}}
 });
 assert.equal(response.status,201);
 const body=await response.json();
 assert.equal(body.ok,true);
 assert.ok(body.workstream_count>=1);
 assert.equal(body.assets.length,0);
 assert.equal(modelCalls,3);
 assert.equal(body.engine_mode,"supervised_parallel_specialists");
 assert.ok(queries.some(q=>q.sql.includes("FROM customer_sales_leads WHERE workspace_id=?")&&q.values[0]==="workspace-a"));
 assert.ok(queries.some(q=>q.sql.includes("FROM customer_business_profiles WHERE workspace_id=?")&&q.values[0]==="workspace-a"));
 assert.ok(queries.some(q=>q.sql.includes("INSERT INTO customer_agent_jobs")&&q.values[1]==="workspace-a"));
});
