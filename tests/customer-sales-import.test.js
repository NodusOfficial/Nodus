import test from "node:test";
import assert from "node:assert/strict";
import { parseSalesLeadCsv } from "../customer-sales-import.js";

test("parses quoted commas, escaped quotes and multiline buyer needs", () => {
  const rows = parseSalesLeadCsv('name,need,email,company\n"Ada, B.","Needs a quote: ""fast""\nand a review",ADA@example.com,Acme');
  assert.equal(rows[0].name, "Ada, B.");
  assert.equal(rows[0].need, 'Needs a quote: "fast"\nand a review');
  assert.equal(rows[0].email, "ada@example.com");
  assert.equal(rows[0].stage, "new");
});

test("rejects missing required fields, malformed rows and invalid values", () => {
  assert.throws(() => parseSalesLeadCsv("name,email\nAda,ada@example.com"), /requires a 'need'/);
  assert.throws(() => parseSalesLeadCsv("name,need\nAda"), /requires name and need/);
  assert.throws(() => parseSalesLeadCsv("name,need,stage\nAda,Need,wonky"), /unsupported sales stage/);
  assert.throws(() => parseSalesLeadCsv("name,need,deal_value\nAda,Need,-4"), /invalid deal value/);
  assert.throws(() => parseSalesLeadCsv('name,need\nAda,"unclosed'), /unclosed quoted field/);
});

test("rejects duplicate emails, unknown columns and row-limit overflow", () => {
  assert.throws(() => parseSalesLeadCsv("name,need,email\nAda,Need,a@b.com\nBob,Need,A@B.com"), /Duplicate email/);
  assert.throws(() => parseSalesLeadCsv("name,need,password\nAda,Need,secret"), /Unsupported CSV column/);
  assert.throws(() => parseSalesLeadCsv("name,need\nAda,Need\nBob,Need", { maxRows: 1 }), /exceeds the 1-row/);
});

test("accepts UTF-8 BOM, normalises currency and preserves optional fields", () => {
  const [lead] = parseSalesLeadCsv('\uFEFFname,need,currency,deal_value,next_follow_up_at\nAda,Need,eur,120.5,2026-12-08');
  assert.equal(lead.currency, "EUR");
  assert.equal(lead.deal_value, 120.5);
  assert.equal(lead.next_follow_up_at, "2026-12-08");
});
