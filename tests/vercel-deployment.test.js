import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("Vercel serves static assets and proxies backend routes to Cloudflare", async () => {
  const config = JSON.parse(await readFile(resolve(root, "vercel.json"), "utf8"));
  assert.equal(config.outputDirectory, "dist");
  assert.equal(config.buildCommand, "npm run build:vercel");
  assert.ok(config.rewrites.some((route) => route.source === "/api/:path*" && route.destination === "https://nodus-official.pages.dev/api/:path*"));
  assert.ok(config.rewrites.some((route) => route.source === "/billing/return"));
  assert.ok(config.rewrites.some((route) => route.source === "/billing/cancel"));
});

test("Vercel build includes every public asset embedded by the Cloudflare Worker", async () => {
  const vercelBuild = await readFile(resolve(root, "scripts/build-vercel.mjs"), "utf8");
  const cloudflareBuild = await readFile(resolve(root, "scripts/build-worker.mjs"), "utf8");
  const assets = [...vercelBuild.matchAll(/^  "([^"]+)",?$/gm)].map((match) => match[1]);
  for (const asset of assets) {
    assert.ok(cloudflareBuild.includes('"' + asset + '"'), "Cloudflare asset manifest is missing " + asset);
  }
  assert.ok(assets.includes("core.css"));
  assert.ok(!assets.includes("neural.css"));
  assert.ok(!assets.includes("neural-ui.js"));
  assert.ok(assets.includes("platform.html"));
  assert.ok(assets.includes("customer.html"));
  assert.ok(assets.includes("billing-return.html"));
});

test("Cloudflare runtime and database configuration remain in the repository", async () => {
  const worker = await readFile(resolve(root, "_worker.js"), "utf8");
  const cloudflare = await readFile(resolve(root, "wrangler.toml"), "utf8");
  const migrations = await readFile(resolve(root, "wrangler.migrations.toml"), "utf8");
  const scheduledWorker = await readFile(resolve(root, "wrangler.sales-agent.toml"), "utf8");
  assert.match(worker, /STATIC_ASSETS/);
  assert.match(cloudflare, /pages_build_output_dir/);
  assert.match(cloudflare, /binding = "LEADS_DB"/);
  assert.match(migrations, /migrations_dir = "schema"/);
  assert.match(scheduledWorker, /crons/);
});
