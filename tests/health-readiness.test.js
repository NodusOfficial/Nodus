import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";
function database(tables){return{prepare(sql){const table=sql.match(/FROM ([a-z_]+)/)?.[1];return{async all(){if(!tables.includes(table))throw new Error("no such table");return{results:[]}},bind(){return this},async run(){return{meta:{changes:1}}},async first(){return{window_started_at:Date.now(),request_count:1}}}}}}
test("public lead intake remains available without founder credentials when D1 is configured",async()=>{
 const tables=["customer_accounts","customer_workspaces","customer_invitations","customer_sessions","customer_requests","customer_updates","customer_password_resets","customer_account_events","customer_sales_leads","customer_sales_activities","customer_sales_agent_settings","customer_sales_agent_runs","customer_sales_tasks","customer_business_profiles","billing_orders","billing_subscriptions","customer_entitlements","paypal_webhook_events"];
 const db=database(tables);
 const health=await worker.fetch(new Request("https://nodus.example/api/health"),{LEADS_DB:db,AI:{}});
 const healthBody=await health.json();assert.equal(healthBody.capabilities.publicUsageProtection,true);assert.equal(healthBody.capabilities.accountRequired,false);assert.equal(healthBody.capabilities.clientAccessRequired,false);assert.equal(healthBody.capabilities.persistentBusinessMemory,false);
 const response=await worker.fetch(new Request("https://nodus.example/api/leads",{method:"POST",headers:{"content-type":"application/json","origin":"https://nodus.example","cf-connecting-ip":"203.0.113.9"},body:JSON.stringify({name:"Alex Example",email:"alex@example.com",company:"Example Co",industry:"B2B services",need:"Stalled opportunities"})}),{LEADS_DB:db});
 assert.equal(response.status,201);
});
test("health keeps privileged and customer capabilities gated without secrets",async()=>{
 const tables=["customer_accounts","customer_workspaces","customer_invitations","customer_sessions","customer_requests","customer_updates","customer_password_resets","customer_account_events","customer_sales_leads","customer_sales_activities","customer_sales_agent_settings","customer_sales_agent_runs","customer_sales_tasks","billing_orders","billing_subscriptions","customer_entitlements","paypal_webhook_events"];
 const response=await worker.fetch(new Request("https://nodus.example/api/health"),{LEADS_DB:database(tables),AI:{}});
 const body=await response.json();assert.equal(body.capabilities.publicMicroWork,true);assert.equal(body.capabilities.nativeCommitmentIntelligence,true);assert.equal(body.capabilities.externalModelDependency,false);assert.equal(body.capabilities.publicUsageProtection,true);assert.equal(body.capabilities.accountRequired,false);assert.equal(body.capabilities.clientAccessRequired,false);
});
