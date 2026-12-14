import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

test("operational briefing is a routed, workspace-scoped product surface", async () => {
  const html = await readFile(new URL("../workspace.html", import.meta.url), "utf8");
  const js = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
  const redirects = await readFile(new URL("../_redirects", import.meta.url), "utf8");
  assert.match(html, /href="\/briefing" data-route="\/briefing"/);
  assert.match(redirects, /^\/briefing \/workspace\.html 200$/m);
  assert.match(js, /async function briefingPage\(\)/);
  assert.match(js, /if\(path==="\/briefing"\)markup=await briefingPage\(\)/);
  assert.match(js, /What changed\?/);
  assert.match(js, /What matters\?/);
  assert.match(js, /What should happen next\?/);
  new Script(js, { filename: "workspace.js" });
});

test("briefing distinguishes calibrated probabilities from evidence confidence", async () => {
  const js = await readFile(new URL("../workspace.js", import.meta.url), "utf8");
  assert.match(js, /Probability: Not calibrated/);
  assert.match(js, /Evidence confidence/);
  assert.match(js, /Risk probability is not invented/);
  assert.match(js, /Observed condition/);
  assert.match(js, /Continuous Feedback/);
  assert.match(js, /\["Accepted","accepted"\],\["Completed","completed"\],\["Ignored","ignored"\],\["Wrong","rejected"\]/);
});

test("public product site explains all six operating outputs", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  for (const phrase of [
    "Operational briefing",
    "Opportunity intelligence",
    "Risk intelligence",
    "Client intelligence",
    "Project intelligence",
    "Continuous feedback"
  ]) assert.ok(html.toLowerCase().includes(phrase.toLowerCase()), "missing " + phrase);
  assert.match(html, /id="intelligence"/);
});

test("published plan limits match the current commercial specification", async () => {
  const html = await readFile(new URL("../pricing.html", import.meta.url), "utf8");
  for (const phrase of [
    "$0", "$99", "$299", "1 workspace", "10 clients", "20 projects",
    "50 recommendations / month", "100 clients", "250 projects",
    "Up to 10 team members", "Extended history", "Cross-team visibility"
  ]) assert.ok(html.includes(phrase), "missing plan detail " + phrase);
  assert.match(html, /does not imply automatic checkout/i);
  assert.match(html, /Close probability remains uncalibrated|Probability estimates and forecasts are not fabricated/i);
});
