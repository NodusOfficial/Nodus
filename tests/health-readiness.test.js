import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

test("health does not advertise rate-limited features without the admin secret", async () => {
  const tables = [
    "customer_accounts", "customer_workspaces", "customer_invitations", "customer_sessions",
    "customer_requests", "customer_updates", "customer_password_resets", "customer_account_events",
    "customer_sales_leads", "customer_sales_activities", "customer_sales_agent_settings",
    "customer_sales_agent_runs", "customer_sales_tasks", "billing_orders",
    "billing_subscriptions", "customer_entitlements", "paypal_webhook_events"
  ];
  const db = {
    prepare(sql) {
      const table = sql.match(/FROM ([a-z_]+)/)?.[1];
      return { async all() { if (!tables.includes(table)) throw new Error("no such table"); return { results: [] }; } };
    }
  };
  const response = await worker.fetch(new Request("https://nodus.example/api/health"), {
    LEADS_DB: db,
    AI: {},
    PAYPAL_CLIENT_ID: "configured",
    PAYPAL_CLIENT_SECRET: "configured",
    PAYPAL_WEBHOOK_ID: "configured",
    NODUS_PRICE_USD: "99.00"
  });
  const body = await response.json();
  assert.equal(body.capabilities.leadIntake, false);
  assert.equal(body.capabilities.customerSalesAi, false);
  assert.equal(body.capabilities.billing, false);
  assert.equal(body.capabilities.clientActivationConfigured, false);
});
