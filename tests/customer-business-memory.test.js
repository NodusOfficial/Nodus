import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function customerDatabase(){
 const writes=[];
 const profile={company:"Example Co",website:"https://example.com",industry:"B2B services",revenue_model:"Project-based",products_services:"Consulting",target_customers:"Mid-market firms",lead_sources:"Referrals",sales_process:"Discovery to proposal",average_deal_value:"5000 USD",monthly_lead_volume:"50-200",monthly_revenue_range:"10k-50k",pain_points:"Stalled proposals",profile_status:"complete",created_at:"2026-12-01T00:00:00.000Z",updated_at:"2026-12-10T00:00:00.000Z"};
 return{writes,prepare(sql){let values=[];return{sql,get values(){return values},bind(...args){values=args;return this},async first(){if(sql.includes("FROM customer_sessions"))return{account_id:"account-1",email:"owner@example.com",workspace_id:"workspace-authenticated",display_name:"Owner",company:"Example Co",workspace_status:"active",session_id:"session-1"};if(sql.includes("FROM customer_business_profiles"))return profile;return null},async run(){writes.push({sql,values});return{success:true,meta:{changes:1}}},async all(){return{results:[]}}}},async batch(statements){for(const statement of statements)writes.push({sql:statement.sql,values:statement.values});return statements.map(()=>({success:true,meta:{changes:1}}))}};
}
const auth={Authorization:"Bearer "+("x".repeat(48))};
test("customer Business Memory reads only the authenticated workspace profile",async()=>{
 const db=customerDatabase();
 const r=await worker.fetch(new Request("https://nodus.example/api/customer/business-profile",{headers:auth}),{LEADS_DB:db});
 assert.equal(r.status,200);const body=await r.json();assert.equal(body.profile.industry,"B2B services");assert.equal(body.profile_status,"complete");
});
test("customer Business Memory writes are tenant-scoped to the authenticated session",async()=>{
 const db=customerDatabase();
 const payload={workspace_id:"attacker-workspace",industry:"Manufacturing",revenue_model:"Distribution",products_services:"Industrial parts",target_customers:"Retailers",sales_process:"Quote to purchase",website:"https://example.org",average_deal_value:"12000 INR",monthly_lead_volume:"200",monthly_revenue_range:"50k-250k",pain_points:"Slow follow-up"};
 const r=await worker.fetch(new Request("https://nodus.example/api/customer/business-profile",{method:"PUT",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify(payload)}),{LEADS_DB:db});
 assert.equal(r.status,200);const profileWrite=db.writes.find(x=>x.sql.includes("INSERT INTO customer_business_profiles"));
 assert.ok(profileWrite);assert.equal(profileWrite.values[0],"workspace-authenticated");assert.notEqual(profileWrite.values[0],"attacker-workspace");
});
test("customer Business Memory rejects incomplete profiles",async()=>{
 const db=customerDatabase();
 const r=await worker.fetch(new Request("https://nodus.example/api/customer/business-profile",{method:"PUT",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify({industry:"B2B services"})}),{LEADS_DB:db});
 assert.equal(r.status,400);
});
