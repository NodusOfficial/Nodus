import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("health endpoint never represents preview execution as autonomous or production-ready", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.capabilities.customerAuth, false);
  assert.equal(body.capabilities.customerWorkspace, false);
  assert.equal(body.capabilities.customerPasswordRecovery, false);
  assert.equal(body.capabilities.customerDataExport, false);
  assert.equal(body.capabilities.customerDataDeletion, false);
  assert.equal(body.capabilities.livePaymentVerified, false);
  assert.equal(body.capabilities.productionDeploymentVerified, false);
  assert.equal(body.capabilities.autonomousExecution, false);
  assert.equal(body.capabilities.externalActions, false);
  assert.equal(body.capabilities.supervisedInternalExecution, false);
  assert.equal(body.status, "not-configured");
});

test("customer and founder customer-operations portals are embedded in the Worker", async () => {
  for (const path of ["/customer.html","/customers.html"]) {
    const response = await worker.fetch(new Request("https://nodus.example"+path), {});
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /text\/html/);
  }
});

test("legacy invitation route is retired and admin workspace endpoints reject unauthenticated access", async () => {
  const invite = await worker.fetch(new Request("https://nodus.example/api/customer/invitations", {
    method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({email:"customer@example.com"})
  }), {});
  assert.equal(invite.status, 410);
  const workspaces = await worker.fetch(new Request("https://nodus.example/api/admin/customer-workspaces"), {});
  assert.equal(workspaces.status, 401);
  const payments = await worker.fetch(new Request('https://nodus.example/api/admin/manual-payments'), {});
  assert.equal(payments.status, 401);
});

test("customer password recovery requires a configured database and admin recovery issuance is protected", async () => {
  const reset = await worker.fetch(new Request("https://nodus.example/api/customer/reset-password", {
    method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({reset_token:"x".repeat(40),password:"a-strong-example-password"})
  }), {});
  assert.equal(reset.status,503);
  const issue = await worker.fetch(new Request("https://nodus.example/api/admin/customer-password-resets", {
    method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:"customer@example.com"})
  }), {});
  assert.equal(issue.status,401);
});

test("commercial access pages are informational and public checkout remains disabled", async () => {
  const billing = await worker.fetch(new Request("https://nodus.example/billing.html"), {});
  assert.equal(billing.status, 200);
  assert.match(await billing.text(), /Access begins with a conversation/);
  for (const path of ["/billing/return", "/billing/cancel"]) {
    const response = await worker.fetch(new Request("https://nodus.example"+path), {});
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /Access is arranged/);
  }
  const config = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {});
  assert.equal(config.status, 200);
  assert.deepEqual(await config.json(), {
    access_model: "direct_engagement",
    public_pricing: false,
    payment_intake: false,
    checkout_enabled: false
  });
});

test("customer data deletion is founder-token protected", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/admin/customer-workspaces/delete", {
    method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({workspace_id:"workspace",confirm_email:"customer@example.com",reason:"Customer request"})
  }), {});
  assert.equal(response.status,401);
});

test("health rejects partially applied customer and billing schemas", async () => {
  const available = new Set(["customer_accounts", "customer_sales_leads", "billing_orders"]);
  const db = {
    prepare(sql) {
      const table = sql.match(/FROM ([a-z_]+)/)?.[1];
      return {
        async all() {
          if (!available.has(table)) throw new Error("no such table: " + table);
          return { results: [] };
        }
      };
    }
  };
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "test-admin-token",
    PAYPAL_CLIENT_ID: "configured",
    PAYPAL_CLIENT_SECRET: "configured",
    PAYPAL_WEBHOOK_ID: "configured",
    NODUS_PRICE_USD: "99.00"
  });
  const body = await response.json();
  assert.equal(body.capabilities.customerAuth, false);
  assert.equal(body.capabilities.customerSalesAgent, false);
  assert.equal(body.capabilities.revenueOutcomeFeedback, false);
  assert.equal(body.capabilities.billing, false);
});


test("health identifies a production Pages deployment from injected commit metadata", async () => {
  const commit = "a".repeat(40);
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {
    CF_PAGES: "1",
    CF_PAGES_BRANCH: "main",
    CF_PAGES_COMMIT_SHA: commit,
    CF_PAGES_URL: "https://preview-hash.nodus-official.pages.dev"
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.capabilities.productionDeploymentVerified, true);
  assert.deepEqual(body.deployment, {
    platform: "cloudflare-pages",
    branch: "main",
    commit,
    url: "https://preview-hash.nodus-official.pages.dev"
  });
});

test("health does not mark a preview branch as a production deployment", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {
    CF_PAGES: "1",
    CF_PAGES_BRANCH: "feature/preview",
    CF_PAGES_COMMIT_SHA: "b".repeat(40),
    CF_PAGES_URL: "https://preview-hash.nodus-official.pages.dev"
  });
  const body = await response.json();
  assert.equal(body.capabilities.productionDeploymentVerified, false);
});
