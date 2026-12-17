import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("health describes the open public micro-work service and its actual limits", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "nodus-public-intelligence");
  assert.equal(body.mode, "open-public-micro-work");
  assert.equal(body.status, "public-service-unavailable");
  assert.equal(body.capabilities.accountRequired, false);
  assert.equal(body.capabilities.clientAccessRequired, false);
  assert.equal(body.capabilities.statelessTasks, true);
  assert.equal(body.capabilities.persistentBusinessMemory, false);
  assert.equal(body.capabilities.continuousBusinessMonitoring, false);
  assert.equal(body.capabilities.externalActions, false);
});

test("Sovreth homepage, public workbench and private workspace have distinct routes", async () => {
  const homepage = await worker.fetch(new Request("https://nodus.example/"), {});
  assert.equal(homepage.status, 200);
  const homepageHtml = await homepage.text();
  assert.match(homepageHtml, /Sovreth/i);
  assert.ok(homepageHtml.includes('href="/work"'));
  assert.doesNotMatch(homepageHtml, /data-micro-form/);

  const workbench = await worker.fetch(new Request("https://nodus.example/work"), {});
  assert.equal(workbench.status, 200);
  const workbenchHtml = await workbench.text();
  assert.match(workbenchHtml, /SOVRETH — Public Intelligence Workbench/);
  assert.match(workbenchHtml, /data-micro-form/);
  assert.match(workbenchHtml, /name="task"/);
  assert.match(workbenchHtml, /name="input"/);
  assert.doesNotMatch(workbenchHtml, /secure sign-in|password recovery/i);

  const access = await worker.fetch(new Request("https://nodus.example/access"), {});
  const accessHtml = await access.text();
  assert.equal(access.status, 200);
  assert.match(accessHtml, /SOVRETH/i);
  assert.match(accessHtml, /secure sign-in link/i);
  assert.match(accessHtml, /id="access-form"/);
  assert.doesNotMatch(accessHtml, /data-micro-form/);

  for (const path of ["/workspace","/feed","/daily-briefings","/weekly-reports"]) {
    const response = await worker.fetch(new Request("https://nodus.example"+path), {});
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, /SOVRETH — Intelligence workspace/, path);
    assert.ok(html.includes("workspace.js"), path);
    assert.doesNotMatch(html, /data-micro-form/, path);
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

test("billing aliases do not expose checkout and remain on the public product site", async () => {
  const billingFile = await worker.fetch(new Request("https://nodus.example/billing.html"), {});
  const billingHtml = await billingFile.text();
  assert.equal(billingFile.status, 200);
  assert.match(billingHtml, /Sovreth/i);
  assert.doesNotMatch(billingHtml, /data-checkout|startCheckout|PayPal checkout|paypal\\.com\\/checkout/i);
  for (const path of ["/billing/return", "/billing/cancel", "/billing/complete"]) {
    const response = await worker.fetch(new Request("https://nodus.example"+path), {});
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, /Sovreth/i, path);
    assert.doesNotMatch(html, /data-checkout|startCheckout|PayPal checkout|paypal\\.com\\/checkout/i, path);
  }
  const config = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {});
  assert.equal(config.status, 200);
  assert.deepEqual(await config.json(), {
    access_model: "public_tasks_open",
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

test("health reports public task protection independently of legacy customer schemas", async () => {
  const available = new Set(["customer_accounts", "customer_sales_leads", "billing_orders"]);
  const db = {
    prepare(sql) {
      const table = sql.match(/FROM ([a-z_]+)/)?.[1];
      return {
        async all() {
          if (!available.has(table)) throw new Error("no such table: " + table);
          return { results: [] };
        },
        async run() { return { success: true }; },
        async first() { return null; }
      };
    }
  };
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), { LEADS_DB: db });
  const body = await response.json();
  assert.equal(body.capabilities.publicUsageProtection, true);
  assert.equal(body.capabilities.publicMicroWork, false);
  assert.equal(body.capabilities.persistentBusinessMemory, false);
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
