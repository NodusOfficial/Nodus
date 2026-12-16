import test from "node:test";
import assert from "node:assert/strict";
import { observeWorkspaceWebsite } from "../workers/sales-agent.js";

function observationDb(source, observations = []) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      const statement = {
        sql, args: [],
        bind(...args) { this.args = args; return this; },
        async run() { calls.push({ sql: this.sql, args: this.args }); return { meta: { changes: 1 } }; },
        async first() { calls.push({ sql: this.sql, args: this.args }); return source; },
        async all() { calls.push({ sql: this.sql, args: this.args }); return { results: observations }; }
      };
      return statement;
    }
  };
}

test("workspace website observation persists a baseline and exposes provenance", async () => {
  const db = observationDb({
    id: "source-1", source_url: "https://acme.example.org/", hostname: "acme.example.org",
    last_content_hash: "", etag: "", last_modified: "", enabled: 1
  }, [{
    id: "observation-1", source_id: "source-1", observed_at: "2026-12-16T12:00:00.000Z",
    observation_type: "baseline", title: "Acme", description: "Industrial analytics",
    excerpt: "Acme provides industrial analytics for manufacturing teams and supply chains.",
    content_hash: "hash-1", analysis_status: "pending"
  }]);
  const now = new Date("2026-12-16T12:00:00.000Z");
  const result = await observeWorkspaceWebsite(db, "workspace-1", { website: "https://acme.example.org/" }, now,
    async () => new Response("<html><head><title>Acme</title></head><body><main><p>Acme provides industrial analytics for manufacturing teams and supply chains.</p></main></body></html>", {
      headers: { "content-type": "text/html" }
    }));
  assert.equal(result.status, "baseline");
  assert.equal(result.pending_analysis, 1);
  assert.equal(result.observations[0].id, "observation-1");
  assert.equal(result.observations[0].source_url, "https://acme.example.org/");
  assert.ok(db.calls.some(call => call.sql.includes("INSERT INTO customer_intelligence_observations")));
});

test("changed public evidence stales only source-asserted memory", async () => {
  const db = observationDb({
    id: "source-1", source_url: "https://acme.example.org/", hostname: "acme.example.org",
    last_content_hash: "old-hash", etag: "", last_modified: "", enabled: 1
  }, [{
    id: "observation-2", source_id: "source-1", observed_at: "2026-12-16T12:15:00.000Z",
    observation_type: "content_changed", title: "Acme updated", description: "",
    excerpt: "Acme has changed its published product information for manufacturing customers.",
    content_hash: "new-hash", analysis_status: "pending"
  }]);
  const result = await observeWorkspaceWebsite(db, "workspace-1", { website: "https://acme.example.org/" }, new Date("2026-12-16T12:15:00.000Z"),
    async () => new Response("<html><head><title>Acme updated</title></head><body><main><p>Acme has changed its published product information for manufacturing customers.</p></main></body></html>", {
      headers: { "content-type": "text/html" }
    }));
  assert.equal(result.status, "changed");
  assert.ok(db.calls.some(call => call.sql.includes("UPDATE customer_intelligence_memory SET epistemic_status='stale'")));
});

test("workspace website observation refuses an unsafe profile URL before making a request", async () => {
  const db = observationDb(null);
  let requested = false;
  const result = await observeWorkspaceWebsite(db, "workspace-1", { website: "http://127.0.0.1/admin" }, new Date(),
    async () => { requested = true; });
  assert.equal(result.status, "website_url_not_eligible_for_public_observation");
  assert.equal(requested, false);
  assert.equal(db.calls.length, 0);
});
