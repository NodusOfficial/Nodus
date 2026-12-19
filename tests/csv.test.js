import test from "node:test";
import assert from "node:assert/strict";
import { parseCsvRecords } from "../engine/csv.js";

test("parses ordinary CSV records, normalises headers and trims cells",()=>{
  assert.deepEqual(parseCsvRecords("ID,Amount,Currency\ninv-1,1200,USD\n"),[{id:"inv-1",amount:"1200",currency:"USD"}]);
});

test("parses quoted commas, escaped quotes and embedded line breaks",()=>{
  const rows=parseCsvRecords('id,description,note\r\n1,"Parts, freight","He said ""paid"""\r\n2,"Second line\ncontinued","ok"');
  assert.equal(rows[0].description,"Parts, freight");
  assert.equal(rows[0].note,'He said "paid"');
  assert.equal(rows[1].description,"Second line\ncontinued");
});

test("handles UTF-8 BOM and CRLF input",()=>{
  assert.deepEqual(parseCsvRecords("\uFEFFid,name\r\n1,Acme\r\n"),[{id:"1",name:"Acme"}]);
});

test("rejects duplicate and empty headers",()=>{
  assert.throws(()=>parseCsvRecords("id,ID\n1,2"),/duplicate headers/);
  assert.throws(()=>parseCsvRecords("id,,amount\n1,2,3"),/headers cannot be empty/);
});

test("rejects malformed quoted fields and inconsistent column counts",()=>{
  assert.throws(()=>parseCsvRecords('id,name\n1,"Acme'),/unclosed quoted field/);
  assert.throws(()=>parseCsvRecords('id,name\n1,Ac"me'),/Unexpected quote/);
  assert.throws(()=>parseCsvRecords("id,name\n1,Acme,extra"),/expected 2/);
});

test("ignores completely empty rows and enforces row limits",()=>{
  assert.deepEqual(parseCsvRecords("id,name\n\n1,Acme\n\n"),[{id:"1",name:"Acme"}]);
  assert.throws(()=>parseCsvRecords("id\n1\n2",{maxRows:1}),/row limit/);
});
