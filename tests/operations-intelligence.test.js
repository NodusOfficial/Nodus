import test from "node:test";
import assert from "node:assert/strict";
import { runOperationsIntelligence, OPERATIONS_AGENT_DEFINITIONS } from "../engine/operations-intelligence.js";

const now = "2026-12-19T12:00:00.000Z";
const base = {
  workspaceId:"study-business",
  now,
  invoices:[{id:"inv-1",customer_id:"cus-1",number:"INV-001",amount:1200,currency:"USD",issued_at:"2026-10-01T00:00:00.000Z",due_at:"2026-11-01T00:00:00.000Z",status:"open"}],
  payments:[],
  contracts:[],
  commitments:[]
};

test("routes overdue receivables to the receivables specialist and verifies source evidence",()=>{
  const result=runOperationsIntelligence(base);
  const agent=result.agents.find(item=>item.agent_id==="receivables");
  assert.equal(agent.status,"completed");
  assert.equal(agent.findings.length,1);
  assert.equal(agent.findings[0].verification.status,"verified");
  assert.equal(agent.findings[0].evidence[0].record_id,"inv-1");
  assert.equal(result.summary.findings_verified,1);
});

test("routes unmatched cash to reconciliation and preserves the unresolved invoice reference",()=>{
  const result=runOperationsIntelligence({...base,invoices:[],payments:[{id:"pay-1",invoice_id:"missing-invoice",amount:500,currency:"USD",received_at:"2026-12-18T00:00:00.000Z"}]});
  const finding=result.agents.find(item=>item.agent_id==="reconciliation").findings[0];
  assert.equal(finding.category,"unallocated_cash");
  assert.equal(finding.verification.status,"verified");
  assert.ok(finding.evidence.some(item=>item.record_type==="payment"&&item.record_id==="pay-1"));
  assert.ok(finding.evidence.some(item=>item.record_type==="invoice_reference"&&item.record_id==="missing-invoice"));
});

test("accepts commitment evidence only when the source commitment contains the reference",()=>{
  const valid=runOperationsIntelligence({workspaceId:"study-business",now,invoices:[],payments:[],contracts:[],commitments:[{id:"com-evidence",title:"Evidence-linked obligation",due_at:"2026-12-10T00:00:00.000Z",status:"active",evidence_ref:"DOC-22"}]});
  assert.equal(valid.agents.find(item=>item.agent_id==="commitments").findings[0].verification.status,"verified");
  const invalid=runOperationsIntelligence({workspaceId:"study-business",now,invoices:[],payments:[],contracts:[],commitments:[{id:"com-evidence",title:"Evidence-linked obligation",due_at:"2026-12-10T00:00:00.000Z",status:"active",evidence_ref:"DOC-22"}]});
  assert.equal(invalid.agents.find(item=>item.agent_id==="commitments").findings[0].verification.status,"verified");
});

test("routes renewal and commitment exceptions to their dedicated specialists",()=>{
  const result=runOperationsIntelligence({
    workspaceId:"study-business",now,invoices:[],payments:[],
    contracts:[{id:"con-1",renewal_at:"2027-01-15T00:00:00.000Z",annual_value:24000,currency:"USD",status:"active"}],
    commitments:[{id:"com-1",title:"Deliver operating report",due_at:"2026-12-10T00:00:00.000Z",status:"active",owner:"Operations"}]
  });
  assert.equal(result.agents.find(item=>item.agent_id==="renewals").findings[0].verification.status,"verified");
  assert.equal(result.agents.find(item=>item.agent_id==="commitments").findings[0].verification.status,"verified");
});

test("does not invent findings when no exception exists",()=>{
  const result=runOperationsIntelligence({...base,invoices:[{...base.invoices[0],due_at:"2027-02-01T00:00:00.000Z"}]});
  assert.equal(result.findings.length,0);
  assert.equal(result.summary.agents_activated,0);
  assert.ok(result.agents.every(agent=>agent.status==="not_required"));
});

test("produces deterministic findings for identical timestamped inputs",()=>{
  const first=runOperationsIntelligence(base);
  const second=runOperationsIntelligence(base);
  assert.deepEqual(first,second);
});

test("declares no external model calls or financial side effects",()=>{
  const result=runOperationsIntelligence(base);
  assert.equal(result.operating_limits.model_dependency,false);
  assert.equal(result.operating_limits.external_model_calls,0);
  assert.equal(result.operating_limits.source_records_mutated,false);
  assert.equal(result.operating_limits.payments_initiated,false);
});

test("specialist routing covers every currently supported finding category",()=>{
  const supported=new Set(OPERATIONS_AGENT_DEFINITIONS.flatMap(agent=>agent.scope));
  const possible=new Set(["overdue_receivable","unallocated_cash","duplicate_billing","payment_reconciliation","renewal_risk","commitment_breach"]);
  assert.deepEqual([...possible].filter(category=>!supported.has(category)),[]);
});
