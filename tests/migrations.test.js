import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

test("schema migration numbers are unique", async () => {
  const files = (await readdir(new URL("../schema/", import.meta.url)))
    .filter((name) => /^\d+_.+\.sql$/.test(name));
  const numbers = files.map((name) => name.match(/^(\d+)_/)[1]);
  assert.equal(new Set(numbers).size, numbers.length, "duplicate migration number found");
});

test("future workspace task idempotency is tenant-scoped", async () => {
  const sql = await readFile(new URL("../docs/future/0014_workspace_sales_operations.sql", import.meta.url), "utf8");
  assert.match(sql, /workspace_tasks_idempotency_idx ON workspace_tasks\(workspace_id, idempotency_key\)/);
});


test("reserved workspace schema stays outside the active migration directory", async () => {
  const files = await readdir(new URL("../schema/", import.meta.url));
  assert.equal(files.includes("0014_workspace_sales_operations.sql"), false);
  const config = await readFile(new URL("../wrangler.migrations.toml", import.meta.url), "utf8");
  assert.match(config, /migrations_dir\\s*=\\s*"schema"/);
});
