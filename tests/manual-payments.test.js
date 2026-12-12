import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function paymentDatabase() {
  const writes = [];
  return {
    writes,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async all() { return { results: [] }; },
        async first() {
          if (sql.includes("SELECT window_started_at,request_count")) {
            return { window_started_at: Date.now(), request_count: 1 };
          }
          return null;
        },
        async run() {
          writes.push({ sql, values });
          return { success: true, meta: { changes: 1 } };
        }
      };
    }
  };
}

const validPayPalMe = "https://www.paypal.me/nodus-example";

test("client code activation fails closed when the server secret is absent", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/customer/redeem-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "NODUSAICDT", email: "client@example.com", name: "Client", company: "Example", password: "long-enough-password" })
  }), { LEADS_DB: {}, NODUS_ADMIN_TOKEN: "admin" });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /not configured/i);
});

test("manual payment intake stays disabled until a valid PayPal.Me destination exists", async () => {
  const db = paymentDatabase();
  const response = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "admin"
  });
  assert.equal(response.status, 200);
  const config = await response.json();
  assert.equal(config.manual_payment_available, false);
  assert.equal(config.paypal_me_url, "");

  const invalid = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "admin",
    NODUS_PAYPAL_ME_URL: "https://example.com/pay"
  });
  const invalidConfig = await invalid.json();
  assert.equal(invalidConfig.manual_payment_available, false);
  assert.equal(invalidConfig.paypal_me_url, "");
});

test("manual payment configuration exposes only a valid HTTPS PayPal.Me destination", async () => {
  const db = paymentDatabase();
  const response = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "admin",
    NODUS_PAYPAL_ME_URL: validPayPalMe
  });
  const config = await response.json();
  assert.equal(config.manual_payment_available, true);
  assert.equal(config.paypal_me_url, validPayPalMe + "/");
});

test("payment references cannot be submitted before the PayPal.Me destination is configured", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/billing/manual/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tier: "starter", email: "client@example.com", reference: "ABC123456" })
  }), { LEADS_DB: paymentDatabase(), NODUS_ADMIN_TOKEN: "admin" });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /PayPal.Me payment destination/i);
});

test("manual payment intake rejects cross-origin and non-JSON submissions", async () => {
  const env = { LEADS_DB: paymentDatabase(), NODUS_ADMIN_TOKEN: "admin", NODUS_PAYPAL_ME_URL: validPayPalMe };
  const crossOrigin = await worker.fetch(new Request("https://nodus.example/api/billing/manual/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://attacker.example" },
    body: JSON.stringify({ tier: "starter", email: "client@example.com", reference: "ABC123456" })
  }), env);
  assert.equal(crossOrigin.status, 403);

  const wrongType = await worker.fetch(new Request("https://nodus.example/api/billing/manual/submit", {
    method: "POST",
    headers: { "Content-Type": "text/plain", Origin: "https://nodus.example" },
    body: JSON.stringify({ tier: "starter", email: "client@example.com", reference: "ABC123456" })
  }), env);
  assert.equal(wrongType.status, 415);
});

test("valid payment references are recorded as pending and cannot grant access themselves", async () => {
  const db = paymentDatabase();
  const response = await worker.fetch(new Request("https://nodus.example/api/billing/manual/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tier: "growth", email: " Client@Example.com ", reference: "ABC123456" })
  }), { LEADS_DB: db, NODUS_ADMIN_TOKEN: "admin", NODUS_PAYPAL_ME_URL: validPayPalMe });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.status, "pending_verification");
  assert.ok(db.writes.some(x => x.sql.includes("INSERT INTO manual_payment_submissions")));
  assert.ok(!db.writes.some(x => x.sql.includes("INSERT INTO customer_entitlements")));
});

test("payment review requires founder authentication", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/admin/manual-payments"), {
    LEADS_DB: paymentDatabase()
  });
  assert.equal(response.status, 401);
});

test("customer and billing pages expose the verified manual payment journey", async () => {
  const customer = await worker.fetch(new Request("https://nodus.example/customer.html"), {});
  assert.equal(customer.status, 200);
  const customerHtml = await customer.text();
  assert.match(customerHtml, /Verified payment activation/);
  assert.match(customerHtml, /href="\\/billing\\.html"/);
  assert.match(customerHtml, /redeem-code/);

  const billing = await worker.fetch(new Request("https://nodus.example/billing.html"), {});
  assert.equal(billing.status, 200);
  const billingHtml = await billing.text();
  assert.match(billingHtml, /Starter/);
  assert.match(billingHtml, /Growth/);
  assert.match(billingHtml, /Scale/);
  assert.match(billingHtml, /api\/billing\/config/);
  assert.match(billingHtml, /api\/billing\/manual\/submit/);
});
