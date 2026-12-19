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

test("React prototype preserves compatibility destinations and key product boundaries", async () => {
  const app = await read("react-site/src/App.jsx");
  for (const route of ["/work", "/product", "/intelligence-system", "/trust", "/work-products", "/docs", "/contact"]) {
    assert.ok(app.includes(route), "missing route " + route);
  }
  for (const phrase of ["Missing information stays visible", "External actions require the appropriate authority", "PRODUCT CONCEPT / NOT LIVE CUSTOMER DATA"]) {
    assert.ok(app.includes(phrase), "missing product boundary " + phrase);
  }
});

test("Cloudflare build serves the Vishn AI research site and independent Operations product", async () => {
  const build = await read("scripts/build-worker.mjs");
  const home = await read("index.html");
  assert.doesNotMatch(build, /assets\["index\.html"\] = assets\["micro-work\.html"\]/);
  assert.doesNotMatch(build, /react-dist/);
  assert.doesNotMatch(build, /micro-work\.js|micro-work\.css|uno-public\.css|uno-public\.js/);
  assert.match(build, /engine\/independent-orchestrator\.js/);
  assert.match(build, /engine\/csv\.js/);
  assert.match(build, /"\/work":"assurance\.html"/);
  assert.match(build, /"\/operations":"assurance\.html"/);
  assert.match(home, /INDEPENDENT AI RESEARCH & ENGINEERING/);
  assert.match(home, /Vishn Operations/);
  assert.match(home, /href="\/agent"/);
  assert.match(build, /vishn\.css/);
  assert.match(build, /vishn\.js/);
});
