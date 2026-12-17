import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const read = path => readFile(resolve(process.cwd(), path), "utf8");

test("React experience uses official React Bits components and dual theme tokens", async () => {
  const app = await read("react-site/src/App.jsx");
  const style = await read("react-site/src/style.css");
  const theme = await read("nodus-theme.css");
  assert.match(app, /BlurText/);
  assert.match(app, /AnimatedContent/);
  assert.match(app, /SpotlightCard/);
  assert.match(app, /localStorage\.setItem\("nodus-theme"/);
  assert.match(style, /data-theme="light"/);
  assert.match(style, /data-theme="dark"/);
  assert.match(theme, /html\[data-theme="light"\]/);
  assert.match(theme, /html\[data-theme="dark"\]/);
  assert.match(style, /prefers-reduced-motion/);
});

test("React homepage preserves existing NODUS destinations and key product boundaries", async () => {
  const app = await read("react-site/src/App.jsx");
  for (const route of ["/work", "/product", "/intelligence-system", "/trust", "/work-products", "/docs", "/contact"]) {
    assert.ok(app.includes(route), "missing route " + route);
  }
  for (const phrase of ["Missing information stays visible", "External actions require the appropriate authority", "PRODUCT CONCEPT / NOT LIVE CUSTOMER DATA"]) {
    assert.ok(app.includes(phrase), "missing product boundary " + phrase);
  }
});

test("Cloudflare build keeps the marketing homepage separate from the public task interface", async () => {
  const build = await read("scripts/build-worker.mjs");
  assert.ok(!build.includes('assets["index.html"] = assets["micro-work.html"]'));
  assert.ok(build.includes('"/work":"micro-work.html"'));
  assert.ok(build.includes("Preserve the real marketing homepage at /. " ) || build.includes("Preserve the real marketing homepage at /. The"));
  assert.doesNotMatch(build, /react-dist/);
  assert.ok(build.includes("micro-work.js"));
  assert.ok(build.includes("micro-work.css"));
});
