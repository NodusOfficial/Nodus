import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

test("manual payment verification grants a 30-day entitlement before marking payment verified", async () => {
  const payment = {
    id: "payment-1",
    customer_email: "buyer@example.com",
    tier: "starter",
    amount: "299.00",
    status: "pending"
  };
  const entitlements = [];
  const statements = [];
  const db = {
    prepare(sql) {
      let params = [];
      const statement = {
        sql,
        bind(...values) { params = values; this.params = values; return this; },
        async first() {
          if (sql.startsWith("SELECT id,customer_email,tier,amount,status FROM manual_payment_submissions")) {
            return payment ? { ...payment } : null;
          }
          if (sql.startsWith("SELECT status FROM manual_payment_submissions")) {
            return payment ? { status: payment.status } : null;
          }
          throw new Error("Unexpected first query: " + sql);
        },
        async run() {
          if (sql.startsWith("UPDATE manual_payment_submissions SET status='verified'")) {
            if (payment.status === "pending" && payment.id === params[1]) {
              payment.status = "verified";
              payment.reviewed_at = params[0];
              payment.reviewed_by = "founder";
            }
            return { meta: { changes: 1 } };
          }
          throw new Error("Unexpected run query: " + sql);
        }
      };
      return statement;
    },
    async batch(batchStatements) {
      for (const statement of batchStatements) {
        statements.push(statement.sql);
        if (statement.sql.startsWith("INSERT OR IGNORE INTO customer_entitlements")) {
          const [entitlementId, sourceId, startsAt, endsAt, createdAt, paymentId] = statement.params;
          // Mirror D1's sequential batch semantics: this SELECT sees the payment's
          // state at the exact point this statement runs.
          if (payment.status === "pending" && payment.id === paymentId) {
            entitlements.push({
              id: entitlementId,
              customer_email: payment.customer_email,
              source_type: "manual",
              source_id: sourceId,
              status: "active",
              starts_at: startsAt,
              ends_at: endsAt,
              created_at: createdAt
            });
          }
        } else if (statement.sql.startsWith("UPDATE manual_payment_submissions SET status='verified'")) {
          await statement.run();
        } else {
          throw new Error("Unexpected batch query: " + statement.sql);
        }
      }
      return { success: true };
    }
  };

  const response = await worker.fetch(new Request("https://nodus.example/api/admin/manual-payments", {
    method: "POST",
    headers: {
      "Authorization": "Bearer test-admin-token",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ id: "payment-1", action: "verify" })
  }), {
    NODUS_ADMIN_TOKEN: "test-admin-token",
    LEADS_DB: db
  });

  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.status, "verified");
  assert.equal(entitlements.length, 1);
  assert.equal(entitlements[0].customer_email, "buyer@example.com");
  assert.equal(entitlements[0].source_type, "manual");
  assert.ok(Date.parse(entitlements[0].ends_at) - Date.parse(entitlements[0].starts_at) >= 30 * 24 * 60 * 60 * 1000 - 1000);
  assert.ok(statements[0].startsWith("INSERT OR IGNORE INTO customer_entitlements"));
  assert.ok(statements[1].startsWith("UPDATE manual_payment_submissions"));
});


function schemaReadyDatabase() {
  return {
    prepare(sql) {
      return {
        async all() {
          if (!sql.includes("FROM billing_orders") && !sql.includes("FROM customer_entitlements") &&
            !sql.includes("FROM billing_subscriptions") && !sql.includes("FROM manual_payment_submissions")) {
            throw new Error("Unexpected schema probe: " + sql);
          }
          return { results: [] };
        }
      };
    }
  };
}

test("manual billing stays disabled until a valid operator-owned PayPal.Me destination is configured", async () => {
  const db = schemaReadyDatabase();
  const unavailable = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db
  });
  const unavailableBody = await unavailable.json();
  assert.equal(unavailableBody.manual_payment_available, false);
  assert.ok(unavailableBody.tiers.every(tier => !tier.manual_payment_url));

  const configured = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db,
    NODUS_PAYPAL_ME_URL: "https://paypal.me/AuthorisedOperator"
  });
  const configuredBody = await configured.json();
  assert.equal(configuredBody.manual_payment_available, true);
  assert.ok(configuredBody.tiers.every(tier => !Object.hasOwn(tier, "manual_payment_url")),
    "The payment destination must never be returned to the public billing API.");
});

test("manual billing rejects non-PayPal.Me, insecure, credential-bearing and decorated URLs", async () => {
  const db = schemaReadyDatabase();
  for (const invalidUrl of [
    "http://paypal.me/AuthorisedOperator",
    "https://evil.example/AuthorisedOperator",
    "https://paypal.me/AuthorisedOperator?redirect=evil.example",
    "https://user:pass@paypal.me/AuthorisedOperator",
    "https://paypal.me/AuthorisedOperator/299"
  ]) {
    const response = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
      LEADS_DB: db,
      NODUS_PAYPAL_ME_URL: invalidUrl
    });
    const body = await response.json();
    assert.equal(body.manual_payment_available, false, invalidUrl);
    assert.ok(body.tiers.every(tier => !tier.manual_payment_url), invalidUrl);
  }
});


test("billing page disables payment submission until a verified destination is configured", async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const html = await readFile(resolve(root, "billing.html"), "utf8");
  assert.match(html, /id="submit" type="button" disabled/);
  assert.match(html, /submit\.disabled=!ready/);
  assert.match(html, /No payment destination is configured/);
  assert.match(html, /Do not send funds or submit a transaction reference/);
});
