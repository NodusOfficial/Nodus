import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";
function database(){
 const writes=[];
 return{writes,prepare(sql){let values=[];return{sql,get values(){return values},bind(...args){values=args;return this},async all(){return{results:[]}},async first(){return null},async run(){writes.push({sql,values});return{success:true,meta:{changes:1}}}}},async batch(statements){for(const statement of statements)writes.push({sql:statement.sql,values:statement.values});return statements.map(()=>({success:true,meta:{changes:1}}))}};
}
test("public commercial configuration exposes direct engagement only",async()=>{
 const r=await worker.fetch(new Request("https://nodus.example/api/billing/config"),{});assert.equal(r.status,200);assert.deepEqual(await r.json(),{access_model:"direct_engagement",public_pricing:false,payment_intake:false,checkout_enabled:false});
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
 assert.equal(r.status,201);const d=await r.json();assert.equal(d.email,"client@example.com");assert.equal(d.access_days,45);assert.match(d.activation_url,/customer\.html\?invite=/);assert.ok(Date.parse(d.activation_expires_at)>Date.now());assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_entitlements")));assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_invitations")));
});
test("founder access provisioning validates email and duration",async()=>{
 for(const body of [{email:"not-an-email",days:30},{email:"client@example.com",days:0},{email:"client@example.com",days:3651}]){const r=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer founder-secret"},body:JSON.stringify(body)}),{LEADS_DB:database(),NODUS_ADMIN_TOKEN:"founder-secret"});assert.equal(r.status,400)}
});
test("customer activation page uses single-use invitations and no shared activation code",async()=>{
 const r=await worker.fetch(new Request("https://nodus.example/customer.html?invite=example"),{});const html=await r.text();assert.match(html,/Activate your private workspace/);assert.match(html,/accept-invite/);assert.match(html,/accept-invite/);assert.doesNotMatch(html,/redeem-code|access code/i);
});
