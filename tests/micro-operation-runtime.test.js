import test from "node:test";
import assert from "node:assert/strict";
import {
  AgentRegistry,
  createMicroOperation,
  runMicroOperationPlan,
  transitionOperation
} from "../engine/micro-operation-runtime.js";

const verified = async ({ operation, result }) => ({
  verified: result?.ok === true,
  evidence: result?.ok === true ? [{ operation_id: operation.id, check: "postcondition" }] : [],
  reason: "Postcondition was not met"
});

test("creates typed bounded operations and rejects missing identity", () => {
  const op = createMicroOperation({
    id: "inspect-1",
    objective: "Inspect invoice records",
    agentId: "finance",
    capability: "inspect_receivables"
  });
  assert.equal(op.status, "proposed");
  assert.equal(op.permission, "read");
  assert.throws(() => createMicroOperation({ objective: "missing id" }), /requires id/);
});

test("state machine rejects illegal transitions", () => {
  const op = createMicroOperation({
    id: "inspect-2", objective: "Inspect", agentId: "finance", capability: "inspect"
  });
  assert.throws(() => transitionOperation(op, "completed"), /Invalid operation transition/);
});

test("runs dependent micro-operations and verifies each result", async () => {
  const registry = new AgentRegistry()
    .register({
      id: "finance",
      capabilities: ["inspect_receivables"],
      async execute() { return { ok: true, invoice_count: 2 }; }
    })
    .register({
      id: "operations",
      capabilities: ["prepare_internal_task"],
      async execute({ getDependencyResult }) {
        const prior = getDependencyResult("inspect");
        return { ok: prior?.result?.invoice_count === 2, task: "Review two invoices" };
      }
    });

  const result = await runMicroOperationPlan({
    registry,
    verify: verified,
    operations: [
      createMicroOperation({
        id: "inspect", objective: "Inspect receivables",
        agentId: "finance", capability: "inspect_receivables"
      }),
      createMicroOperation({
        id: "prepare", objective: "Prepare internal task",
        agentId: "operations", capability: "prepare_internal_task",
        dependencies: ["inspect"]
      })
    ]
  });

  assert.equal(result.status, "completed");
  assert.equal(result.counts.completed, 2);
  assert.equal(result.operations[1].result.task, "Review two invoices");
  assert.equal(result.operations[1].evidence.length, 1);
});

test("write operations wait for explicit approval", async () => {
  let executed = false;
  const registry = new AgentRegistry().register({
    id: "operations",
    capabilities: ["create_task"],
    async execute() { executed = true; return { ok: true }; }
  });
  const operation = createMicroOperation({
    id: "write-1", objective: "Create internal task",
    agentId: "operations", capability: "create_task", permission: "write", actionType: "task.create"
  });
  const result = await runMicroOperationPlan({
    operations: [operation], registry, verify: verified
  });
  assert.equal(result.operations[0].status, "awaiting_approval");
  assert.equal(executed, false);
});

test("failed verification blocks dependent operations", async () => {
  let downstreamRan = false;
  const registry = new AgentRegistry()
    .register({ id: "a", capabilities: ["first"], async execute() { return { ok: true }; } })
    .register({ id: "b", capabilities: ["second"], async execute() { downstreamRan = true; return { ok: true }; } });
  const result = await runMicroOperationPlan({
    registry,
    verify: async () => ({ verified: false, evidence: [], reason: "No authoritative postcondition" }),
    operations: [
      createMicroOperation({ id: "first", objective: "First", agentId: "a", capability: "first" }),
      createMicroOperation({ id: "second", objective: "Second", agentId: "b", capability: "second", dependencies: ["first"] })
    ]
  });
  assert.equal(result.operations[0].status, "failed");
  assert.equal(result.operations[1].status, "blocked");
  assert.equal(downstreamRan, false);
});

test("rejects dependency cycles before executing anything", async () => {
  const registry = new AgentRegistry().register({
    id: "a", capabilities: ["work"], async execute() { return { ok: true }; }
  });
  await assert.rejects(() => runMicroOperationPlan({
    registry, verify: verified,
    operations: [
      createMicroOperation({ id: "a1", objective: "A", agentId: "a", capability: "work", dependencies: ["b1"] }),
      createMicroOperation({ id: "b1", objective: "B", agentId: "a", capability: "work", dependencies: ["a1"] })
    ]
  }), /cycle/);
});

test("approval-gated dependency blocks downstream work without stalling the scheduler", async () => {
  let downstreamRan = false;
  const registry = new AgentRegistry()
    .register({ id: "a", capabilities: ["write"], async execute() { return { ok: true }; } })
    .register({ id: "b", capabilities: ["read"], async execute() { downstreamRan = true; return { ok: true }; } });
  const result = await runMicroOperationPlan({
    registry,
    verify: verified,
    operations: [
      createMicroOperation({ id: "approval", objective: "Approved write", agentId: "a", capability: "write", permission: "write", actionType: "task.create" }),
      createMicroOperation({ id: "dependent", objective: "Read after write", agentId: "b", capability: "read", dependencies: ["approval"] })
    ]
  });
  assert.equal(result.operations[0].status, "awaiting_approval");
  assert.equal(result.operations[1].status, "blocked");
  assert.equal(downstreamRan, false);
});

import { hasResolvedSourceEvidence, runReceivablesMicroWorkflow } from "../engine/receivables-micro-workflow.js";
import { createDecisionValidityEnvelope } from "../engine/decision-validity-envelope.js";

const overdueInvoice = {
  id: "invoice-100",
  number: "INV-100",
  customer_id: "customer-1",
  amount: 1250,
  currency: "USD",
  issued_at: "2026-01-01T00:00:00.000Z",
  due_at: "2026-02-01T00:00:00.000Z",
  status: "open"
};

test("finance and operations agents execute and verify an overdue receivables worklist", async () => {
  const result = await runReceivablesMicroWorkflow({
    workspaceId: "workspace-test",
    invoices: [overdueInvoice],
    payments: [],
    now: "2026-12-19T00:00:00.000Z"
  });
  assert.equal(result.status, "completed");
  assert.equal(result.counts.completed, 2);
  assert.equal(result.operations[0].agentId, "finance_agent");
  assert.equal(result.operations[1].agentId, "operations_agent");
  assert.equal(result.operations[1].result.tasks.length, 1);
  assert.equal(result.operations[1].result.tasks[0].sourceFindingId, "overdue-invoice:invoice-100");
});

test("internal task creation requires explicit approval and post-write verification", async () => {
  let created = 0;
  const result = await runReceivablesMicroWorkflow({
    workspaceId: "workspace-test",
    invoices: [overdueInvoice],
    payments: [],
    now: "2026-12-19T00:00:00.000Z",
    approvals: ["create-collection-task-0"],
    createInternalTask: async task => {
      created++;
      return { id: "task-verified-1", title: task.title };
    },
    verifyInternalTask: async record => ({
      verified: record?.id === "task-verified-1",
      taskId: record?.id
    })
  });
  assert.equal(created, 1);
  assert.equal(result.taskCreation.status, "completed");
  assert.equal(result.taskCreation.operations[0].status, "completed");
  assert.equal(result.taskCreation.operations[0].evidence[0].task_id, "task-verified-1");
});

test("constitutional policy blocks operations when the kill switch is engaged", async () => {
  let executed = false;
  const registry = new AgentRegistry().register({
    id: "operations", capabilities: ["create_task"],
    async execute() { executed = true; return { ok: true }; }
  });
  const operation = createMicroOperation({
    id: "paused-write", objective: "Create internal task",
    agentId: "operations", capability: "create_task",
    permission: "write", actionType: "task.create"
  });
  const result = await runMicroOperationPlan({
    operations: [operation], registry, policy: { pause_all: 1 }, approvals: ["paused-write"], verify: verified
  });
  assert.equal(result.operations[0].status, "blocked");
  assert.equal(executed, false);
});

test("external operations require a valid grant, per-action approval and current decision envelope", async () => {
  let executed = false;
  const registry = new AgentRegistry().register({
    id: "connector", capabilities: ["send_external"],
    async execute() { executed = true; return { ok: true }; }
  });
  const now = Date.now();
  const decisionValidityEnvelope = createDecisionValidityEnvelope({
    operation: {
      id: "external-1", actionType: "external_connector_write",
      resourceScope: "tenant:workspace-1", idempotencyKey: "external-1"
    },
    evidence: [{ id: "invoice-state", version: "v3", observedAt: now - 1000, validUntil: now + 120000 }],
    authority: {
      principal: "operator:1", scopes: ["finance:write"],
      epoch: "7", expiresAt: now + 120000
    },
    policyVersion: "policy-4",
    preconditions: [{ key: "invoiceVersion", expected: 3 }],
    fencingToken: 12,
    expiresAt: now + 60000,
    verificationPlan: ["read back external record", "compare persisted state"],
    createdAt: now
  });
  const decisionValidityContext = {
    now: now + 1000,
    evidenceVersions: { "invoice-state": "v3" },
    authority: {
      principal: "operator:1", scopes: ["finance:write"],
      epoch: "7", expiresAt: now + 120000
    },
    policyVersion: "policy-4",
    resourceScope: "tenant:workspace-1",
    preconditions: { invoiceVersion: 3 },
    minimumFencingToken: 12
  };
  const operation = createMicroOperation({
    id: "external-1", objective: "Perform authorised external write",
    agentId: "connector", capability: "send_external",
    permission: "external", actionType: "external_connector_write",
    resourceScope: "tenant:workspace-1", decisionValidityEnvelope
  });
  const grants = {
    "external-1": { action_type: "external_connector_write", expires_at: "2999-01-01T00:00:00.000Z" }
  };
  const noGrant = await runMicroOperationPlan({
    operations: [operation], registry, approvals: ["external-1"],
    decisionValidityContext, verify: verified
  });
  assert.equal(noGrant.operations[0].status, "awaiting_approval");
  assert.equal(executed, false);

  const staleAuthority = await runMicroOperationPlan({
    operations: [operation], registry, approvals: ["external-1"], grants,
    decisionValidityContext: {
      ...decisionValidityContext,
      authority: { ...decisionValidityContext.authority, epoch: "8" }
    },
    verify: verified
  });
  assert.equal(staleAuthority.operations[0].status, "blocked");
  assert.match(staleAuthority.operations[0].error, /authority_epoch_changed/);
  assert.equal(executed, false);

  const withGrant = await runMicroOperationPlan({
    operations: [operation], registry, approvals: ["external-1"], grants,
    decisionValidityContext, verify: verified
  });
  assert.equal(withGrant.operations[0].status, "completed");
  assert.equal(executed, true);
});

test("rejects a decision envelope replayed against a different operation", async () => {
  let executed = false;
  const registry = new AgentRegistry().register({
    id: "connector", capabilities: ["send_external"],
    async execute() { executed = true; return { ok: true }; }
  });
  const now = Date.now();
  const decisionValidityEnvelope = createDecisionValidityEnvelope({
    operation: {
      id: "original", actionType: "external_connector_write",
      resourceScope: "tenant:workspace-1", idempotencyKey: "original"
    },
    evidence: [{ id: "source", version: "1", observedAt: now - 100, validUntil: now + 60000 }],
    authority: { principal: "operator", scopes: ["finance:write"], epoch: "1", expiresAt: now + 60000 },
    policyVersion: "1", preconditions: [], fencingToken: 1,
    expiresAt: now + 30000, verificationPlan: ["read-after-write"], createdAt: now
  });
  const operation = createMicroOperation({
    id: "replay", objective: "Attempt envelope replay",
    agentId: "connector", capability: "send_external",
    permission: "external", actionType: "external_connector_write",
    resourceScope: "tenant:workspace-1", decisionValidityEnvelope
  });
  const result = await runMicroOperationPlan({
    operations: [operation], registry, approvals: ["replay"],
    grants: { replay: { action_type: "external_connector_write", expires_at: "2999-01-01T00:00:00.000Z" } },
    verify: verified
  });
  assert.equal(result.operations[0].status, "blocked");
  assert.match(result.operations[0].error, /does not match the operation identity/);
  assert.equal(executed, false);
});

test("unknown action types are denied by the constitutional permission engine", async () => {
  let executed = false;
  const registry = new AgentRegistry().register({
    id: "worker", capabilities: ["unknown_work"],
    async execute() { executed = true; return { ok: true }; }
  });
  const operation = createMicroOperation({
    id: "unknown-1", objective: "Unknown action",
    agentId: "worker", capability: "unknown_work",
    permission: "read", actionType: "unregistered.action"
  });
  const result = await runMicroOperationPlan({
    operations: [operation], registry, approvals: ["unknown-1"], verify: verified
  });
  assert.equal(result.operations[0].status, "blocked");
  assert.equal(executed, false);
});


test("source evidence resolution rejects unknown record types and missing source records", () => {
  const invoices = [{ id: "invoice-1" }];
  const payments = [{ id: "payment-1" }];
  assert.equal(hasResolvedSourceEvidence({
    evidence: [{ record_type: "invoice", record_id: "invoice-1" }], invoices, payments
  }), true);
  assert.equal(hasResolvedSourceEvidence({
    evidence: [{ record_type: "payment", record_id: "payment-1" }], invoices, payments
  }), true);
  assert.equal(hasResolvedSourceEvidence({
    evidence: [{ record_type: "customer", record_id: "customer-1" }], invoices, payments
  }), false);
  assert.equal(hasResolvedSourceEvidence({
    evidence: [{ record_type: "invoice", record_id: "invoice-missing" }], invoices, payments
  }), false);
  assert.equal(hasResolvedSourceEvidence({ evidence: [], invoices, payments }), false);
});
