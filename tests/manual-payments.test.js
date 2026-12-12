import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("client code activation fails closed when the server secret is absent", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/customer/redeem-code", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({code:"NODUSAICDT",email:"client@example.com",name:"Client",company:"Example",password:"long-enough-password"})
  }), {LEADS_DB:{},NODUS_ADMIN_TOKEN:"admin"});
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/not configured/i);
});

test("online billing and PayPal API routes are disabled", async () => {
  for (const path of ["/api/billing/config","/api/billing/paypal/order","/api/billing/paypal/subscription","/api/billing/manual/submit","/api/admin/manual-payments","/api/customer/billing","/api/customer/billing/cancel"]) {
    const response = await worker.fetch(new Request("https://nodus.example"+path), {});
    assert.equal(response.status,410,path);
  }
});

test("customer portal exposes code activation and no public pricing or checkout", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/customer.html"), {});
  const html = await response.text();
  assert.match(html,/Paid client activation/);
  assert.match(html,/redeem-code/);
  const visible = html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<script[\s\S]*?<\/script>/gi, "");
  assert.doesNotMatch(visible,/PayPal|Starter|Growth|USD 299|checkout/i);
});
