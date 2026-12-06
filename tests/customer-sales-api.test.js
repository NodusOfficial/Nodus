import test from "node:test";
import assert from "node:assert/strict";
import worker from "../_worker.js";

function customerDatabase() {
  const queries = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() {
          queries.push({ sql: this.sql, values: this.values });
          if (this.sql.includes("FROM customer_sessions s JOIN customer_accounts")) {
            return {
              account_id: "account-a",
              email: "a@example.com",
              workspace_id: "workspace-a",
              display_name: "Account A",
              company: "Company A",
              workspace_status: "active",
              session_id: "session-a"
            };
          }
          if (this.sql.includes("FROM customer_sales_leads WHERE id=? AND workspace_id=?")) {
            return this.values[0] === "lead-a" && this.values[1] === "workspace-a"
              ? { id: "lead-a", stage: "new" }
              : null;
          }
          return null;
        },
        async all() {
          queries.push({ sql: this.sql, values: this.values });
          if (this.sql.includes("FROM customer_sales_leads WHERE workspace_id=?")) {
            return { results: [{ id: "lead-a", name: "Buyer A" }] };
          }
          if (this.sql.includes("FROM customer_sales_tasks WHERE workspace_id=?")) {
            return { results: [] };
          }
          return { results: [] };
        },
        async run() {
          queries.push({ sql: this.sql, values: this.values });
          return { meta: { changes: 1 } };
        }
      };
      return statement;
    },
    async batch(statements) {
      for (const statement of statements) queries.push({ sql: statement.sql, values: statement.values });
      return statements.map(() => ({ meta: { changes: 1 } }));
    }
  };
  return { db, queries };
}

const request = (path, options = {}) => new Request("https://nodus.example" + path, {
  ...options,
  headers: { Authorization: "Bearer " + "customer-session-token-".padEnd(48, "x"), ...(options.headers || {}) }
});

test("customer sales reads always use the workspace from the authenticated session", async () => {
  const { db, queries } = customerDatabase();
  const response = await worker.fetch(request("/api/customer/sales/leads"), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "test-admin-token"
  });
  assert.equal(response.status, 200);
  const sessionQuery = queries.find((entry) => entry.sql.includes("FROM customer_sessions s JOIN customer_accounts"));\n  assert.match(sessionQuery.sql, /e\\.starts_at<=\\?/);\n  assert.equal(sessionQuery.values.length, 4);\n  assert.equal(sessionQuery.values[0], sessionQuery.values[1]);\n  assert.equal(sessionQuery.values[1], sessionQuery.values[3]);\n  const query = queries.find((entry) => entry.sql.includes("FROM customer_sales_leads WHERE workspace_id=?"));
  assert.deepEqual(query.values, ["workspace-a"]);
});

test("customer cannot update a lead owned by another workspace", async () => {
  const { db, queries } = customerDatabase();
  const response = await worker.fetch(request("/api/customer/sales/leads", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: "lead-b", stage: "won", workspace_id: "workspace-b" })
  }), {
    LEADS_DB: db,
    NODUS_ADMIN_TOKEN: "test-admin-token"
  });
  assert.equal(response.status, 404);
  const lookup = queries.find((entry) => entry.sql.includes("FROM customer_sales_leads WHERE id=? AND workspace_id=?"));
  assert.deepEqual(lookup.values, ["lead-b", "workspace-a"]);
});
