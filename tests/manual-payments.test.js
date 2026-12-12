import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function database() {
  const writes=[];
  return {
    writes,
    prepare(sql) {
      let values=[];
      return {
        bind(...args){values=args;return this;},
        async all(){return {results:[]};},
        async first(){return null;},
        async run(){writes.push({sql,values});return {success:true,meta:{changes:1}};}
      };
    }
  };
}

test("public commercial configuration exposes direct engagement only",async()=>{
  const response=await worker.fetch(new Request("https://nodus.example/api/billing/config"),{});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{access_model:"direct_engagement",public_pricing:false,payment_intake:false,checkout_enabled:false});
});

test("public payment submission endpoint is disabled",async()=>{
  const response=await worker.fetch(new Request("https://nodus.example/api/billing/manual/submit",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tier:"starter",email:"client@example.com",reference:"ABC123456"})
  }),{LEADS_DB:database(),NODUS_ADMIN_TOKEN:"admin",NODUS_PAYPAL_ME_URL:"https://www.paypal.me/example"});
  assert.equal(response.status,410);
  assert.match((await response.json()).error,/contact NODUS/i);
});

test("founder access provisioning requires authentication",async()=>{
  const response=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"client@example.com",days:30})
  }),{LEADS_DB:database(),NODUS_ACCESS_CODE:"private-code"});
  assert.equal(response.status,401);
});

test("founder can enable a customer email for a chosen access period",async()=>{
  const db=database();
  const response=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer founder-secret"},
    body:JSON.stringify({email:" Client@Example.com ",days:45,note:"Agreed engagement"})
  }),{LEADS_DB:db,NODUS_ADMIN_TOKEN:"founder-secret",NODUS_ACCESS_CODE:"private-code"});
  assert.equal(response.status,201);
  const result=await response.json();
  assert.equal(result.email,"client@example.com");
  assert.equal(result.access_days,45);
  assert.equal(result.activation_url,"https://nodus.example/customer.html");
  assert.ok(Date.parse(result.ends_at)>Date.parse(result.starts_at));
  assert.ok(db.writes.some(x=>x.sql.includes("INSERT INTO customer_entitlements")&&x.values[1]==="client@example.com"));
});

test("founder access provisioning validates email and duration",async()=>{
  for(const body of [{email:"not-an-email",days:30},{email:"client@example.com",days:0},{email:"client@example.com",days:3651}]){
    const response=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{
      method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer founder-secret"},body:JSON.stringify(body)
    }),{LEADS_DB:database(),NODUS_ADMIN_TOKEN:"founder-secret",NODUS_ACCESS_CODE:"private-code"});
    assert.equal(response.status,400);
  }
});

test("founder access provisioning fails closed when activation code is not configured",async()=>{
  const response=await worker.fetch(new Request("https://nodus.example/api/admin/customer-access",{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer founder-secret"},body:JSON.stringify({email:"client@example.com",days:30})
  }),{LEADS_DB:database(),NODUS_ADMIN_TOKEN:"founder-secret"});
  assert.equal(response.status,503);
});

test("customer activation and commercial pages use direct engagement, not public checkout",async()=>{
  const customer=await worker.fetch(new Request("https://nodus.example/customer.html"),{});
  assert.equal(customer.status,200);
  const customerHtml=await customer.text();
  assert.match(customerHtml,/Private customer activation/);
  assert.match(customerHtml,/same email/i);
  assert.match(customerHtml,/redeem-code/);
  assert.doesNotMatch(customerHtml,/PayPal|pricing page|transaction reference/i);

  const billing=await worker.fetch(new Request("https://nodus.example/billing.html"),{});
  assert.equal(billing.status,200);
  const billingHtml=await billing.text();
  assert.match(billingHtml,/no public subscription tiers/i);
  assert.match(billingHtml,/payment is independently confirmed/i);
  assert.match(billingHtml,/Contact NODUS/);
  assert.doesNotMatch(billingHtml,/PayPal|\$299|\$399|\$499|transaction reference/i);
});
