import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("NODUS core visual system provides responsive expressive surfaces", async () => {
  const css = await readFile(resolve(root, "core.css"), "utf8");
  for (const token of ["--core-bg", "--core-gold", "--core-taupe", ".page-hero", ".policy", ".data-card", "prefers-reduced-motion"]) {
    assert.ok(css.includes(token), "Missing core design token or surface: " + token);
  }
});

test("homepage presents the NODUS operating environment and interactive agent lab", async () => {
  const html = await readFile(resolve(root, "index.html"), "utf8");
  const css = await readFile(resolve(root, "site.css"), "utf8");
  const js = await readFile(resolve(root, "site.js"), "utf8");
  assert.match(html, /Revenue work,/);
  assert.match(html, /class="hero-product"/);
  assert.match(html, /id="run-analysis"/);
  assert.match(html, /id="panel-evidence"/);
  assert.match(html, /id="panel-actions"/);
  assert.match(html, /href="\/customer.html"/);
  assert.match(css, /\.agent-lab/);
  assert.match(css, /\.environment-section/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(js, /addEventListener\('click'/);
  assert.match(js, /Review complete/);
  assert.doesNotMatch(html, /neural\.css|neural-ui\.js/);
});
