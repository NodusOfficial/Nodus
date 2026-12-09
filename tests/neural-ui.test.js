import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("NODUS core visual system provides responsive expressive surfaces", async () => {
  const css = await readFile(resolve(root, "core.css"), "utf8");
  for (const token of ["--core-bg", "--core-blue", "--core-violet", ".page-hero", ".policy", ".data-card", "prefers-reduced-motion"]) {
    assert.ok(css.includes(token), "Missing core design token or surface: " + token);
  }
});

test("homepage owns its visual core without legacy style injection", async () => {
  const html = await readFile(resolve(root, "index.html"), "utf8");
  assert.match(html, /class="hero-visual"/);
  assert.match(html, /class="button-light"/);
  assert.doesNotMatch(html, /neural\.css|neural-ui\.js/);
});
