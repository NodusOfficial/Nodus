import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";
import { webcrypto } from "node:crypto";
import { readFile } from "node:fs/promises";
if (!globalThis.crypto) Object.defineProperty(globalThis, "crypto", { value: webcrypto });
function database(){
 const writes=[];
 return{writes,prepare(sql){let values=[];return{sql,get values(){return values},bind(...args){values=args;return this},async all(){return{results:[]}},async first(){return null},async run(){writes.push({sql,values});return{success:true,meta:{changes:1}}}}},async batch(statements){for(const statement of statements)writes.push({sql:statement.sql,values:statement.values});return statements.map(()=>({success:true,meta:{changes:1}}))}};
}
function invitationDatabase(invitation){
 const writes=[];
 return{writes,prepare(sql){let values=[];return{sql,get values(){return values},bind(...args){values=args;return this},async all(){return{results:[]}},async first(){if(sql.includes("SELECT window_started_at"))return{window_started_at:Date.now(),request_count:1};if(sql.includes("FROM customer_invitations"))return invitation;if(sql.includes("FROM customer_entitlements"))return{id:"entitlement-1"};if(sql.includes("FROM customer_accounts"))return null;return null},async run(){writes.push({sql,values});return{success:true,meta:{changes:1}}}}},async batch(statements){for(const statement of statements)writes.push({sql:statement.sql,values:statement.values});return statements.map(()=>({success:true,meta:{changes:1}}))}};
}
test("public commercial configuration exposes direct engagement only",async()=>{
 const r=await worker.fetch(new Request("https://nodus.example/api/billing/config"),{});assert.equal(r.status,200);assert.deepEqual(await r.json(),{access_model:"public_tasks_open",public_pricing:false,payment_intake:false,checkout_enabled:false});
});
test("public payment submission endpoint is disabled",async()=>{
 const r=await worker.fetch(new Request("https://nodus.example/api/billing/manual/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tier:"starter",email:"client@example.com",reference:"ABC123456"})}),{LEADS_DB:database(),NODUS_ADMIN_TOKEN:"admin",NODUS_PAYPAL_ME_URL:"https://www.paypal.me/example"});
 assert.equal(r.status,410);
});
test("founder access provisioning requires authentication",async()=>{
 const r=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"client@example.com",days:30})}),{LEADS_DB:database()});assert.equal(r.status,401);
});
test("founder grants time-bounded access and receives a unique one-time activation link without a shared secret",async()=>{
 const db=database();
 const r=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer founder-secret"},body:JSON.stringify({email:" Client@Example.com ",days:45,note:"Agreed engagement"})}),{LEADS_DB:db,NODUS_ADMIN_TOKEN:"founder-secret"});
 const responseBody=await r.text();assert.equal(r.status,201,responseBody);const d=JSON.parse(responseBody);assert.equal(d.email,"client@example.com");assert.equal(d.access_days,45);assert.match(d.activation_url,/customer\.html\?invite=/);assert.ok(Date.parse(d.activation_expires_at)>Date.now());assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_entitlements")));assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_invitations")));
});
test("founder access provisioning validates email and duration",async()=>{
 for(const body of [{email:"not-an-email",days:30},{email:"client@example.com",days:0},{email:"client@example.com",days:3651}]){const r=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer founder-secret"},body:JSON.stringify(body)}),{LEADS_DB:database(),NODUS_ADMIN_TOKEN:"founder-secret"});assert.equal(r.status,400)}
});
test("valid one-time invitation creates an isolated workspace with Business Memory and review settings",async()=>{
 const invitation={id:"invite-1",email:"client@example.com",expires_at:new Date(Date.now()+3600000).toISOString(),accepted_at:""};
 const db=invitationDatabase(invitation);
 const r=await worker.fetch(new Request("https://nodus.example/api/customer/accept-invite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({invite_token:"a".repeat(48),name:"Client Owner",company:"Client Co",password:"long-secure-password"})}),{LEADS_DB:db});
 const responseBody=await r.text();assert.equal(r.status,201,responseBody);const d=JSON.parse(responseBody);assert.equal(d.workspace.email,"client@example.com");assert.ok(d.token);
 assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_business_profiles")));
 assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_sales_agent_settings")));
 assert.ok(db.writes.some(x=>x.sql.includes("UPDATE customer_invitations")));
});
test("invalid invitation cannot create a customer workspace",async()=>{
 const db=invitationDatabase(null);
 const r=await worker.fetch(new Request("https://nodus.example/api/customer/accept-invite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({invite_token:"b".repeat(48),name:"Client Owner",company:"Client Co",password:"long-secure-password"})}),{LEADS_DB:db});
 assert.equal(r.status,410);assert.equal(db.writes.some(x=>x.sql.includes("INSERT INTO customer_accounts")),false);
});
test("customer invitation and authenticated sales workspace are published",async()=>{
 const source=await readFile(new URL("../customer.html",import.meta.url),"utf8");
 assert.match(source,/Activate your private workspace/);assert.match(source,/accept-invite/);assert.match(source,/api\/customer\/login/);
 const login=await worker.fetch(new Request("https://nodus.example/customer.html?invite=example"),{});
 assert.equal(login.status,200);const loginHtml=await login.text();assert.match(loginHtml,/Activate your private workspace/);assert.match(loginHtml,/api\/customer\/accept-invite/);
 const sales=await worker.fetch(new Request("https://nodus.example/customer-sales.html"),{});
 assert.equal(sales.status,200);const salesHtml=await sales.text();assert.match(salesHtml,/Your sales operation/);assert.match(salesHtml,/customer-sales-import-loader\.js/);assert.match(salesHtml,/api\/customer\/sales\/agent\/operate/);
 const founder=await worker.fetch(new Request("https://nodus.example/founder"),{});
 assert.equal(founder.status,200);assert.match(await founder.text(),/PRIVATE OPERATING COMMAND/);
});
