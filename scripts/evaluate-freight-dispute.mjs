#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { evaluateFreightInvoiceDispute } from "../engine/freight-invoice-dispute.js";

const file = process.argv[2];
if (!file) {
  process.stderr.write("Usage: node scripts/evaluate-freight-dispute.mjs <case.json>\n");
  process.exit(64);
}
let input;
try {
  input = JSON.parse(await readFile(resolve(file), "utf8"));
} catch (error) {
  process.stderr.write("Could not read case JSON: " + error.message + "\n");
  process.exit(65);
}
try {
  const result = evaluateFreightInvoiceDispute(input);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  if (!result.can_close) process.exitCode = 2;
} catch (error) {
  process.stderr.write("Case rejected: " + error.message + "\n");
  process.exit(65);
}
