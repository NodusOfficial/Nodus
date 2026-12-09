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

test("manual payment intake is available only when its D1 ledger is ready and never exposes the payment destination", async () => {
  const ready = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: schemaReadyDatabase()
  });
  const readyBody = await ready.json();
  assert.equal(readyBody.manual_payment_available, true);
  assert.ok(readyBody.tiers.every(tier => !Object.hasOwn(tier, "manual_payment_url")),
    "The operator's payment destination must never be returned by the public billing API.");

  const unavailableDb = {
    prepare(sql) {
      return {
        async all() {
          if (sql.includes("FROM manual_payment_submissions")) throw new Error("Migration not applied");
          return { results: [] };
        }
      };
    }
  };
  const unavailable = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: unavailableDb
  });
  assert.equal((await unavailable.json()).manual_payment_available, false);
});

test("billing page disables payment submission until the billing ledger is ready", async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const html = await readFile(resolve(root, "billing.html"), "utf8");
  assert.match(html, /id="submit" type="button" disabled/);
  assert.match(html, /submit\.disabled=!ready/);
  assert.match(html, /Payment intake is unavailable/);
  assert.match(html, /Do not send funds or submit a transaction reference/);
});test("manual payment intake is enabled by the applied schema without exposing a payment destination", async () => {
  const db = schemaReadyDatabase();
  const response = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db
  });
  const body = await response.json();
  assert.equal(body.manual_payment_available, true);
  assert.equal(body.manual_payment_mode, "operator_verified");
  assert.ok(body.tiers.every(tier => !Object.hasOwn(tier, "manual_payment_url")),
    "The PayPal.Me destination is shared privately by the authorised operator, never exposed by the public API.");
  assert.equal(body.one_time_available, false);
  assert.equal(body.subscription_available, false);
});

test("billing page disables payment submission until the billing ledger is ready", async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const html = await readFile(resolve(root, "billing.html"), "utf8");
  assert.match(html, /id="submit" type="button" disabled/);
  assert.match(html, /submit\.disabled=!ready/);
  assert.match(html, /Payment intake is unavailable/);
  assert.match(html, /Do not send funds or submit a transaction reference/);
});


test("manual payment readiness depends on its own ledger, not automated billing tables", async () => {
  const db = {
    prepare(sql) {
      return {
        async all() {
          if (sql.includes("FROM billing_orders") || sql.includes("FROM billing_subscriptions")) {
            throw new Error("Automated billing schema is not installed");
          }
          if (sql.includes("FROM customer_entitlements") || sql.includes("FROM manual_payment_submissions")) {
            return { results: [] };
          }
          throw new Error("Unexpected schema probe: " + sql);
        }
      };
    }
  };
  const response = await worker.fetch(new Request("https://nodus.example/api/billing/config"), {
    LEADS_DB: db
  });
  const body = await response.json();
  assert.equal(body.manual_payment_available, true);
  assert.equal(body.one_time_available, false);
  assert.equal(body.subscription_available, false);
});
