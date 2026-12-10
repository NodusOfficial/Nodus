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

test("homepage owns its animated operating-system interface and interactive diagnostic", async () => {
  const html = await readFile(resolve(root, "index.html"), "utf8");
  const css = await readFile(resolve(root, "site.css"), "utf8");
  const js = await readFile(resolve(root, "site.js"), "utf8");
  assert.match(html, /class="stage"/);
  assert.match(html, /id="diagnostic-form"/);
  assert.match(html, /class="button-light"/);
  assert.match(html, /SAMPLE INPUT|SAMPLE DIAGNOSTIC/i);
  assert.match(css, /@keyframes rotate/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(js, /addEventListener\('submit'/);
  assert.doesNotMatch(html, /neural\.css|neural-ui\.js/);
});
