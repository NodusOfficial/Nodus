import test from "node:test";
import assert from "node:assert/strict";
import { parseCSV, analyse } from "../pipeline-check.js";

test("CSV parser preserves quoted commas, escaped quotes and line breaks",()=>{
 const rows=parseCSV('company,stage,note\n"Acme, Inc.",proposal,"said ""yes"""\nNorthstar,new,plain');
 assert.equal(rows[1][0],"Acme, Inc.");
 assert.equal(rows[1][2],'said "yes"');
 assert.equal(rows.length,3);
});

test("pipeline analysis flags overdue, quiet, unassigned and incomplete opportunities",()=>{
 const rows=parseCSV('company,stage,value,currency,owner,last_contact_date,next_step,next_follow_up_date\nAcme,proposal,12000,USD,,2000-01-01,,2000-01-02\nCedar,won,5000,USD,Lee,2000-01-01,Closed,2000-01-02');
 const result=analyse(rows,"iso",14);
 assert.equal(result.checked,2);
 assert.equal(result.rows.length,1);
 assert.ok(result.rows[0].reasons.some(x=>x.includes("overdue")));
 assert.ok(result.rows[0].reasons.some(x=>x.includes("No owner")));
 assert.ok(result.rows[0].reasons.some(x=>x.includes("No next step")));
});

test("unknown date formats are not silently interpreted",()=>{
 const rows=parseCSV('company,stage,last_contact_date\nAcme,proposal,31/12/2026');
 const result=analyse(rows,"iso",14);
 assert.equal(result.invalidDates,1);
 assert.ok(result.rows[0].reasons.includes("Last contact date missing"));
});

test("column mapping can be supplied when source headers are unfamiliar",()=>{
 const rows=parseCSV('Account Name,Deal Phase,Last Touch\nOrion Tools,proposal,2000-01-01');
 const result=analyse(rows,"iso",14,{company:0,stage:1,last:2});
 assert.equal(result.rows.length,1);
 assert.equal(result.rows[0].company,"Orion Tools");
});
