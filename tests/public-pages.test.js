import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pages = [
  "platform.html",
  "assessment.html",
  "agent.html",
  "architecture.html",
  "trust.html",
  "privacy.html",
  "terms.html"
];
const publicPages = ["index.html", ...pages];

test("public pages use the shared NODUS core stylesheet", async () => {
  for (const page of pages) {
    const html = await readFile(resolve(root, page), "utf8");
    assert.match(html, /<title>[^<]+<\/title>/, page + " needs a title");
    assert.match(html, /name="description"/, page + " needs a description");
    assert.match(html, /href="\/enterprise\.css"/, page + " must use the shared design system");
    assert.match(html, /href="\/core\.css"/, page + " must load the shared NODUS core styles");
    assert.doesNotMatch(html, /neural-ui\.js/, page + " must not load the retired UI experiment");
  }
});

test("public page assets resolve to files in the deployment root", async () => {
  for (const page of publicPages) {
    const html = await readFile(resolve(root, page), "utf8");
    if (page !== "index.html") {
      assert.ok(html.includes('href="/core.css"'), page + " must load the shared NODUS core stylesheet");
      assert.ok(!html.includes("neural.css") && !html.includes("neural-ui.js"), page + " must not load the retired UI experiment");
    } else {
      assert.match(html, /class="core-stage"/, "homepage must render the NODUS visual core");
      assert.match(html, /class="pill-link"/, "homepage must use the floating action capsule");
      assert.ok(html.includes('class="demo-shell reveal"'), "homepage must retain the interactive product preview");
    }
    const refs = [...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map((match) => match[1]);
    for (const ref of refs) {
      const path = ref.split(/[?#]/)[0];
      if (!/\.(?:html|css|js|svg|png|webp|woff2?)$/i.test(path)) continue;
      await access(resolve(root, "." + path));
    }
  }
});

test("architecture and trust pages disclose current product boundaries", async () => {
  const architecture = await readFile(resolve(root, "architecture.html"), "utf8");
  const trust = await readFile(resolve(root, "trust.html"), "utf8");
  assert.match(architecture, /separate Worker/i);
  assert.match(architecture, /not autonomously/i);
  assert.match(trust, /does not claim a security certification/i);
  assert.match(trust, /independent security review/i);
});

test("sales page describes supervised rather than autonomous execution", async () => {
  const sales = await readFile(resolve(root, "agent.html"), "utf8");
  assert.match(sales, /SUPERVISED SALES OPERATIONS/);
  assert.match(sales, /External CRM and communication execution are not enabled/);
  assert.doesNotMatch(sales, /NODUS \/ AUTONOMOUS SALES OPERATIONS/);
});


test("advanced-mode Worker embeds every linked public page and shared stylesheet", async () => {
  const build = await readFile(resolve(root, "scripts/build-worker.mjs"), "utf8");
  for (const asset of [...publicPages, ...pages, "enterprise.css", "core.css"]) {
    assert.ok(build.includes('"'+asset+'"'), "Worker asset manifest must include "+asset);
  }
});


test("pipeline assessment is an honest aggregate self-assessment with an opt-in lead path", async () => {
  const html = await readFile(resolve(root, "assessment.html"), "utf8");
  assert.match(html, /self-reported/i);
  assert.match(html, /sales forecast or prediction of revenue/i);
  assert.match(html, /\/api\/leads/);
  assert.match(html, /Do not submit customer names or confidential records/i);
});
