import test from "node:test";
import assert from "node:assert/strict";
import "../nodus-intel.js";
const intel=globalThis.NODUS_INTEL;
test("classifies revenue follow-through",()=>{const r=intel.classify("Review stale opportunities and overdue sales follow-ups");assert.equal(r.id,"revenue_followup");});
test("distinguishes proposal creation",()=>{const r=intel.classify("Draft a statement of work and a client proposal");assert.equal(r.id,"proposal_creation");});
test("creates evidence-aware work plan and blocks autonomous side effects",()=>{const p=intel.buildWorkPlan({objective:"Review overdue delivery commitments and prepare a recovery plan",context:{records:[{type:"commitment",id:"c-1",label:"Launch milestone",status:"blocked"}]}});assert.equal(p.intent.id,"delivery_control");assert.equal(p.business_context.record_count,1);assert.equal(p.business_context.records[0].id,"c-1");assert.ok(p.deliverables.length>=2);assert.ok(p.steps.every(x=>x.status==="proposed"&&x.requires_human_review));assert.equal(p.controls.external_actions_executed,false);assert.equal(p.controls.records_modified,false);assert.ok(p.evidence_required.length>0);});
test("uses an explicit general-work fallback rather than inventing a category",()=>{const p=intel.buildWorkPlan({objective:"Help me coordinate our people and priorities"});assert.equal(p.intent.id,"general_business_work");assert.equal(p.intent.classification_status,"general_review_required");assert.match(p.business_context.context_note,/No matching business records/);});
test("rejects invalid objective lengths",()=>{assert.throws(()=>intel.buildWorkPlan({objective:"short"}),/8 to 5,000/);assert.throws(()=>intel.buildWorkPlan({objective:"x".repeat(5001)}),/8 to 5,000/);});
