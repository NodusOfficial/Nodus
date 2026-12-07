import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("Neural Expressive component primitives are available", async () => {
  const css = await readFile(resolve(root, "neural.css"), "utf8");
  const components = [
    "floating-pill", "prompt-capsule", "circular-action-button",
    "rounded-bottom-sheet", "horizontal-media-carousel", "ambient-gradient-surface",
    "neural-spark", "gradient-orb", "waveform-capsule", "floating-surface-card",
    "full-screen-drawer", "superellipse-container", "dynamic-color-surface",
    "soft-ambient-glow", "expressive-headline", "thin-outline-icon",
    "staggered-reveal", "fluid-morph", "elastic-transition", "fade-through"
  ];
  for (const component of components) {
    assert.ok(css.includes("." + component), "Missing Neural Expressive primitive: " + component);
  }
});

test("mobile navigation is accessible and respects reduced motion", async () => {
  const js = await readFile(resolve(root, "neural-ui.js"), "utf8");
  const css = await readFile(resolve(root, "neural.css"), "utf8");
  assert.match(js, /aria-expanded/);
  assert.match(js, /Escape/);
  assert.match(js, /prefers-reduced-motion/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /rounded-bottom-sheet/);
});
