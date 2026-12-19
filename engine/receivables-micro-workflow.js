// Concrete finance-to-operations workflow built on Vishn's micro-operation runtime.
import { runCommercialAssurance } from "./commercial-assurance.js";
import {
  AgentRegistry,
  createMicroOperation,
  runMicroOperationPlan
} from "./micro-operation-runtime.js";

const asId = value => String(value ?? "").trim();

export function createReceivablesAgentRegistry({ createInternalTask } = {}) {
  const registry = new AgentRegistry();

  registry.register({
    id: "finance_agent",
    capabilities: ["inspect_receivables"],
    async execute({ operation }) {
      const data = operation.inputs;
      const report = runCommercialAssurance({
        workspaceId: data.workspaceId,
        now: data.now,
        invoices: data.invoices,
        payments: data.payments,
        contracts: [],
        commitments: []
      });
      return {
        report,
        findingCount: report.findings.length,
        overdueReceivables: report.findings.filter(item => item.category === "overdue_receivable")
      };
    }
  });

  registry.register({
    id: "operations_agent",
    capabilities: ["prepare_collection_worklist", "create_internal_task"],
    async execute({ operation, getDependencyResult }) {
      if (operation.capability === "prepare_collection_worklist") {
        const inspected = getDependencyResult(operation.inputs.sourceOperationId);
        if (!inspected?.result?.report) throw new Error("Verified finance analysis is unavailable");
        const tasks = inspected.result.overdueReceivables.map(finding => ({
          title: "Review overdue receivable: " + finding.title,
          description: [
            finding.summary,
            "Proposed next step: " + finding.recommended_resolution,
            "Evidence: " + finding.evidence.map(ref => ref.record_type + ":" + ref.record_id).join(", ")
          ].join("\n\n"),
          priority: finding.severity,
          sourceFindingId: finding.id,
          evidence: finding.evidence,
          requiresHumanReview: true
        }));
        return { tasks, sourceFindingCount: inspected.result.findingCount };
      }

      if (typeof createInternalTask !== "function") {
        throw new Error("No authenticated internal-task adapter is configured");
      }
      const prepared = getDependencyResult(operation.inputs.sourceOperationId);
      const task = prepared?.result?.tasks?.[operation.inputs.taskIndex];
      if (!task) throw new Error("Prepared task does not exist");
      return await createInternalTask(task, {
        idempotencyKey: operation.idempotencyKey,
        sourceOperationId: operation.inputs.sourceOperationId
      });
    }
  });

  return registry;
}

export async function runReceivablesMicroWorkflow({
  workspaceId,
  invoices = [],
  payments = [],
  now = new Date().toISOString(),
  createInternalTask,
  verifyInternalTask,
  approvals = [],
  concurrency = 2,
  onEvent,
  saveOperation
} = {}) {
  if (!asId(workspaceId)) throw new Error("workspaceId is required");
  const registry = createReceivablesAgentRegistry({ createInternalTask });
  const inspectId = "inspect-receivables";
  const prepareId = "prepare-collection-worklist";
  const operations = [
    createMicroOperation({
      id: inspectId,
      objective: "Inspect invoice and payment records for receivables exceptions",
      agentId: "finance_agent",
      capability: "inspect_receivables",
      inputs: { workspaceId, invoices, payments, now },
      completionCriteria: ["Commercial assurance report exists", "All findings retain source evidence"]
    }),
    createMicroOperation({
      id: prepareId,
      objective: "Prepare internal collection work for verified overdue receivables",
      agentId: "operations_agent",
      capability: "prepare_collection_worklist",
      dependencies: [inspectId],
      inputs: { sourceOperationId: inspectId },
      completionCriteria: ["Every proposed task references a source finding and evidence"]
    })
  ];

  if (typeof createInternalTask === "function") {
    const prepared = await runMicroOperationPlan({
      operations,
      registry,
      concurrency,
      context: { workspaceId },
      approvals: [],
      onEvent,
      saveOperation,
      verify: async ({ operation, result }) => {
        if (operation.id === inspectId) {
          const invoiceIds = new Set(invoices.map(row => asId(row.id)));
          const paymentIds = new Set(payments.map(row => asId(row.id)));
          const valid = !!result?.report && result.report.findings.every(finding =>
            finding.evidence.every(ref =>
              ref.record_type === "invoice" ? invoiceIds.has(asId(ref.record_id))
                : ref.record_type === "payment" ? paymentIds.has(asId(ref.record_id))
                : true
            )
          );
          return { verified: valid, evidence: valid ? [{ check: "source_record_resolution", invoiceCount: invoiceIds.size, paymentCount: paymentIds.size }] : [] };
        }
        const valid = Array.isArray(result?.tasks) && result.tasks.every(task =>
          !!task.sourceFindingId && Array.isArray(task.evidence) && task.evidence.length > 0
        );
        return { verified: valid, evidence: valid ? result.tasks.map(task => ({ finding_id: task.sourceFindingId, evidence_count: task.evidence.length })) : [] };
      }
    });

    const taskOps = prepared.operations[1].result?.tasks || [];
    const writeOperations = taskOps.map((task, index) => createMicroOperation({
      id: "create-collection-task-" + index,
      objective: "Create an internal collection task for " + task.title,
      agentId: "operations_agent",
      capability: "create_internal_task",
      dependencies: [prepareId],
      inputs: { sourceOperationId: prepareId, taskIndex: index },
      permission: "write",
      idempotencyKey: workspaceId + ":receivables:" + task.sourceFindingId,
      completionCriteria: ["Internal task ID is returned", "Persisted task is independently verified"]
    }));

    if (!writeOperations.length) return prepared;
    const writeResult = await runMicroOperationPlan({
      operations: writeOperations,
      registry,
      concurrency,
      context: { workspaceId },
      approvals,
      onEvent,
      saveOperation,
      verify: async ({ result }) => {
        if (typeof verifyInternalTask !== "function") {
          return { verified: false, evidence: [], reason: "No post-write verification adapter is configured" };
        }
        const checked = await verifyInternalTask(result);
        return {
          verified: checked?.verified === true && !!checked.taskId,
          evidence: checked?.verified === true && checked.taskId
            ? [{ check: "persisted_task_lookup", task_id: String(checked.taskId) }]
            : []
        };
      }
    });
    return {
      status: writeResult.status === "completed" && prepared.status === "completed" ? "completed" : "partial_or_pending",
      preparation: prepared,
      taskCreation: writeResult
    };
  }

  return runMicroOperationPlan({
    operations,
    registry,
    concurrency,
    context: { workspaceId },
    approvals,
    onEvent,
    saveOperation,
    verify: async ({ operation, result }) => {
      if (operation.id === inspectId) {
        const invoiceIds = new Set(invoices.map(row => asId(row.id)));
        const paymentIds = new Set(payments.map(row => asId(row.id)));
        const valid = !!result?.report && result.report.findings.every(finding =>
          finding.evidence.every(ref =>
            ref.record_type === "invoice" ? invoiceIds.has(asId(ref.record_id))
              : ref.record_type === "payment" ? paymentIds.has(asId(ref.record_id))
              : true
          )
        );
        return { verified: valid, evidence: valid ? [{ check: "source_record_resolution", invoiceCount: invoiceIds.size, paymentCount: paymentIds.size }] : [] };
      }
      const valid = Array.isArray(result?.tasks) && result.tasks.every(task =>
        !!task.sourceFindingId && Array.isArray(task.evidence) && task.evidence.length > 0
      );
      return { verified: valid, evidence: valid ? result.tasks.map(task => ({ finding_id: task.sourceFindingId, evidence_count: task.evidence.length })) : [] };
    }
  });
}
