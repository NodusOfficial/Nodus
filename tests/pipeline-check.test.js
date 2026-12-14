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
 const rows=parseCSV('company,stage,value,currency,owner,last_contact_date,next_step,next_follow_up_date\nAcme,proposal,12000,USD,,2000-01-01,Send proposal,2000-01-02\nBirch,proposal,3000,USD,Lee,2026-12-01,,\nCedar,won,5000,USD,Lee,2000-01-01,Closed,2000-01-02');
 const result=analyse(rows,"iso",14,{},new Date("2026-12-11T00:00:00Z"));
 assert.equal(result.checked,3);
 assert.equal(result.active,2);
 assert.equal(result.closed,1);
 assert.equal(result.rows.length,2);
 const acme=result.rows.find(x=>x.company==="Acme");
 const birch=result.rows.find(x=>x.company==="Birch");
 assert.ok(acme.reasons.some(x=>x.includes("overdue")));
 assert.ok(acme.reasons.some(x=>x.includes("No owner")));
 assert.ok(birch.reasons.some(x=>x.includes("No next step")));
});

test("unknown date formats are not silently interpreted",()=>{
 const rows=parseCSV('company,stage,last_contact_date\nAcme,proposal,31/12/2026');
 const result=analyse(rows,"iso",14,{},new Date("2026-12-11T00:00:00Z"));
 assert.equal(result.invalidDates,1);
 assert.ok(result.rows[0].reasons.includes("Last contact date missing"));
 assert.equal(result.data_quality.rows_with_invalid_dates,1);
});

test("column mapping can be supplied when source headers are unfamiliar",()=>{
 const rows=parseCSV('Account Name,Deal Phase,Last Touch\nOrion Tools,proposal,2000-01-01');
 const result=analyse(rows,"iso",14,{company:0,stage:1,last:2},new Date("2026-12-11T00:00:00Z"));
 assert.equal(result.rows.length,1);
 assert.equal(result.rows[0].company,"Orion Tools");
});

test("report separates active and closed deals and never combines currencies",()=>{
 const rows=parseCSV('company,stage,value,currency,owner,last_contact_date,next_step,next_follow_up_date\nAcme,proposal,"12,000",USD,Asha,2026-12-01,Send scope,2026-12-20\nBeta,qualified,20000,INR,Ravi,2026-12-01,Call,2026-12-20\nWon Co,won,9000,USD,Lee,2026-01-01,Closed,2026-01-02');
 const result=analyse(rows,"iso",14,{},new Date("2026-12-11T00:00:00Z"));
 assert.equal(result.active,2);
 assert.equal(result.closed,1);
 assert.deepEqual(result.summary.open_pipeline_value_by_currency,{USD:12000,INR:20000});
 assert.deepEqual(result.summary.flagged_open_value_by_currency,{});
 assert.equal(result.summary.flagged_rate_pct,0);
 assert.ok(result.interpretation_limits.some(x=>x.includes("not a forecast")));
 assert.ok(result.interpretation_limits.some(x=>x.includes("cannot verify that contact occurred")));
});

test("assessment flags only evidence-backed rows and exposes missing data quality",()=>{
 const rows=parseCSV('company,stage,value,currency,owner,last_contact_date,next_step,next_follow_up_date\nAcme,proposal,not-money,US,,not-a-date,,');
 const result=analyse(rows,"iso",14,{},new Date("2026-12-11T00:00:00Z"));
 assert.equal(result.rows.length,1);
 assert.equal(result.rows[0].value,null);
 assert.equal(result.data_quality.invalid_deal_values,1);
 assert.equal(result.data_quality.invalid_date_cells,1);
 assert.equal(result.summary.evidence_quality,"review_required");
});

test("invalid thresholds and clocks are rejected",()=>{
 const rows=parseCSV('company,stage,last_contact_date\nAcme,proposal,2026-12-01');
 assert.throws(()=>analyse(rows,"iso",0,{},new Date("2026-12-11T00:00:00Z")),/threshold/);
 assert.throws(()=>analyse(rows,"iso",14,{},"not-a-date"),/assessment date/);
});
