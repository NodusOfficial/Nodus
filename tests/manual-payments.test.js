import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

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
          if (sql.startsWith("SELECT id,status FROM manual_payment_submissions")) {
            return payment ? { id: payment.id, status: payment.status } : null;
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
