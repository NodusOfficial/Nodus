import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("health describes model-independent Vishn Operations and its actual limits", async () => {
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "vishn-operations");
  assert.equal(body.mode, "model-independent-business-operations");
  assert.equal(body.status, "public-operations-available");
  assert.equal(body.capabilities.localCsvAnalysis, true);
  assert.equal(body.capabilities.independentSpecialistOrchestration, true);
  assert.equal(body.capabilities.externalModelCalls, false);
  assert.equal(body.capabilities.localFileProcessing, true);
  assert.equal(body.capabilities.accountRequired, false);
  assert.equal(body.capabilities.clientAccessRequired, false);
    assert.equal(body.capabilities.persistentBusinessMemory, false);
  assert.equal(body.capabilities.continuousBusinessMonitoring, false);
  assert.equal(body.capabilities.externalActions, false);
});

test("Vishn AI homepage and public Operations are open while the private workspace remains separate", async () => {
  const home = await worker.fetch(new Request("https://nodus.example/"), {});
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /Vishn AI — Intelligence for business operations/);
  assert.match(homeHtml, /href="\/assurance"/);
  assert.match(homeHtml, /href="\/research"/);
  assert.doesNotMatch(homeHtml, /secure sign-in|password recovery/i);

  const work = await worker.fetch(new Request("https://nodus.example/work"), {});
  assert.equal(work.status, 200);
  const workHtml = await work.text();
  assert.match(workHtml, /Vishn Operations — Business Operations Intelligence/);
  assert.match(workHtml, /NO LANGUAGE MODEL/);
  assert.match(workHtml, /NO FILE UPLOAD/);
  assert.match(workHtml, /id="leads"/);
  assert.doesNotMatch(workHtml, /secure sign-in|work email.*send|password recovery/i);

  const research=await worker.fetch(new Request("https://nodus.example/research"),{});
  assert.equal(research.status,200);assert.match(await research.text(),/Research Note 001/);
  const agent=await worker.fetch(new Request("https://nodus.example/agent"),{});
  assert.equal(agent.status,200);assert.match(await agent.text(),/receivables_agent/);

  const access=await worker.fetch(new Request("https://nodus.example/access"),{});
  const accessHtml=await access.text();
  assert.equal(access.status,200);
  assert.match(accessHtml,/Send secure sign-in link/);
  assert.match(accessHtml,/id="access-form"/);
  const customer=await worker.fetch(new Request("https://nodus.example/customer.html"),{});
  assert.equal(customer.status,200);assert.match(await customer.text(),/Activate your private workspace/);
  const customerSales=await worker.fetch(new Request("https://nodus.example/customer-sales.html"),{});
  assert.equal(customerSales.status,200);assert.match(await customerSales.text(),/Your sales operation/);
  const sales=await worker.fetch(new Request("https://nodus.example/sales.html"),{});
  assert.equal(sales.status,200);assert.match(await sales.text(),/Vishn AI — Sales desk/);
  const customers=await worker.fetch(new Request("https://nodus.example/customers.html"),{});
  assert.equal(customers.status,200);assert.match(await customers.text(),/Vishn AI · Customer operations/);
  const billing=await worker.fetch(new Request("https://nodus.example/billing.html"),{});
  assert.equal(billing.status,200);assert.match(await billing.text(),/Vishn AI — Intelligence for business operations/);
  const founder=await worker.fetch(new Request("https://nodus.example/founder"),{});
  assert.equal(founder.status,200);assert.match(await founder.text(),/Founder access token/);
  const protectedLeads=await worker.fetch(new Request("https://nodus.example/api/sales/leads"),{});
  assert.equal(protectedLeads.status,401);
  const protectedCustomerLeads=await worker.fetch(new Request("https://nodus.example/api/customer/sales/leads"),{LEADS_DB:{}});
  assert.equal(protectedCustomerLeads.status,401);
  for(const path of ["/workspace","/feed","/daily-briefings","/weekly-reports"]) {
    const response=await worker.fetch(new Request("https://nodus.example"+path),{});
    assert.equal(response.status,200,path);
    const html=await response.text();
    assert.match(html,/Vishn AI — Intelligence workspace/,path);
    assert.match(html,/workspace\.js/,path);
    assert.doesNotMatch(html,/Vishn Operations — Business Operations Intelligence|NO LANGUAGE MODEL/,path);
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

test("legacy billing URLs never expose a checkout or payment form", async () => {
  for (const path of ["/billing.html", "/billing/return", "/billing/cancel", "/billing/complete"]) {
    const response = await worker.fetch(new Request("https://nodus.example"+path), {});
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, /Vishn AI — Intelligence for business operations/, path);
    assert.doesNotMatch(html, /paypal\\.com|data-payment-form|name="card_number"|name="card_cvc"/i, path);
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
  assert.equal(body.capabilities.publicDemoRateLimitProtection, true);
  assert.equal(body.capabilities.externalModelCalls, false);
  assert.equal(body.capabilities.localCsvAnalysis, true);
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

test("health accepts the canonical production Pages hostname", async () => {
  const commit = "c".repeat(40);
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {
    CF_PAGES: "1",
    CF_PAGES_BRANCH: "main",
    CF_PAGES_COMMIT_SHA: commit,
    CF_PAGES_URL: "https://nodus-official.pages.dev"
  });
  const body = await response.json();
  assert.equal(body.capabilities.productionDeploymentVerified, true);
});
