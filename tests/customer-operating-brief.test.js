import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("customer revenue review exports a print-ready operating brief", async () => {
  const html = await readFile(new URL("../customer-sales.html", import.meta.url), "utf8");
  assert.match(html, /id="report-panel"/);
  assert.match(html, /id="print-report"/);
  assert.match(html, /Print \/ save PDF/);
  assert.match(html, /window\.print\(\)/);
  assert.match(html, /@media print/);
  assert.match(html, /Vishn AI \/ REVENUE OPERATIONS INTELLIGENCE/);
  assert.match(html, /Missing records are not evidence of buyer disinterest/);
  assert.match(html, /break-inside:avoid/);
});
