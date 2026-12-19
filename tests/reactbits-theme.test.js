import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const read = path => readFile(resolve(process.cwd(), path), "utf8");

test("React experience uses official React Bits components and a single dark theme", async () => {
  const app = await read("react-site/src/App.jsx");
  const style = await read("react-site/src/style.css");
  assert.match(app, /BlurText/);
  assert.match(app, /AnimatedContent/);
  assert.match(app, /SpotlightCard/);
  assert.doesNotMatch(app, /ThemeToggle|toggleTheme|nodus-theme/);
  assert.doesNotMatch(style, /data-theme="light"|\.theme-toggle/);
  assert.match(style, /color-scheme:\s*dark/);
  assert.match(style, /prefers-reduced-motion/);
});

test("React homepage preserves existing Vishn AI destinations and key product boundaries", async () => {
  const app = await read("react-site/src/App.jsx");
  for (const route of ["/work", "/product", "/intelligence-system", "/trust", "/work-products", "/docs", "/contact"]) {
    assert.ok(app.includes(route), "missing route " + route);
  }
  for (const phrase of ["Missing information stays visible", "External actions require the appropriate authority", "PRODUCT CONCEPT / NOT LIVE CUSTOMER DATA"]) {
    assert.ok(app.includes(phrase), "missing product boundary " + phrase);
  }
});

test("Cloudflare build serves the Vishn AI product site and a separate live workbench", async () => {
  const build = await read("scripts/build-worker.mjs");
  const home = await read("index.html");
  assert.doesNotMatch(build, /assets\["index\.html"\] = assets\["micro-work\.html"\]/);
  assert.doesNotMatch(build, /react-dist/);
  assert.match(build, /micro-work\.js/);
  assert.match(build, /micro-work\.css/);
  assert.match(build, /nodus-premium\.css/);
  assert.match(build, /nodus-premium\.js/);
  assert.match(build, /"\/work":"micro-work.html"/);
  assert.match(home, /BUSINESS INTELLIGENCE SYSTEMS/);
  assert.match(home, /commercial assurance engine/);
  assert.match(build, /uno-public\.css/);
  assert.match(build, /uno-public\.js/);
});
