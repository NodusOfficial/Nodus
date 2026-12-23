import { evaluatePermission } from "./permissions.js";
import { validateDecisionValidityEnvelope } from "./decision-validity-envelope.js";

// Vishn micro-operation runtime.
// Executes bounded, capability-checked work and treats verification as a separate step.
// No language model is required by this runtime.
const STATES = Object.freeze({
  proposed: ["ready", "failed", "cancelled"],
  ready: ["running", "blocked", "awaiting_approval", "cancelled"],
  running: ["completed", "failed", "awaiting_approval", "blocked", "escalated"],
  awaiting_approval: ["ready", "cancelled", "escalated"],
  blocked: ["ready", "cancelled", "escalated"],
  failed: ["ready", "escalated"],
  escalated: ["ready", "cancelled"],
  completed: [],
  cancelled: []
});

const TERMINAL = new Set(["completed", "cancelled"]);
const text = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";

export function createMicroOperation(input = {}) {
  const id = text(input.id, 120);
  const objective = text(input.objective, 1000);
  const agentId = text(input.agentId, 120);
  const capability = text(input.capability, 120);
  if (!id || !objective || !agentId || !capability) {
    throw new Error("Operation requires id, objective, agentId and capability");
  }
  const permission = input.permission || "read";
  if (!["read", "write", "external"].includes(permission)) {
    throw new Error("Unsupported operation permission");
  }
  const actionType = text(input.actionType, 120) || (permission === "read" ? "data_review" : "");
  if (!actionType) throw new Error("Write and external operations require an explicit actionType");
  return {
    id, objective, agentId, capability, actionType,
    resourceScope: text(input.resourceScope, 240),
    inputs: input.inputs && typeof input.inputs === "object" ? structuredClone(input.inputs) : {},
    dependencies: [...new Set((input.dependencies || []).map(String))],
    permission,
    idempotencyKey: text(input.idempotencyKey || id, 180),
    completionCriteria: Array.isArray(input.completionCriteria) ? input.completionCriteria.map(x => text(x, 300)).filter(Boolean) : [],
    decisionValidityEnvelope: input.decisionValidityEnvelope ? structuredClone(input.decisionValidityEnvelope) : null,
    status: "proposed",
    result: null,
    evidence: [],
    error: null,
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null
  };
}

export function transitionOperation(operation, nextState, patch = {}) {
  if (!STATES[operation.status]?.includes(nextState)) {
    throw new Error("Invalid operation transition: " + operation.status + " -> " + nextState);
  }
  return {
    ...operation,
    ...patch,
    status: nextState,
    ...(nextState === "running" ? { startedAt: new Date().toISOString() } : {}),
    ...(nextState === "completed" ? { completedAt: new Date().toISOString() } : {})
  };
}

export class AgentRegistry {
  #agents = new Map();

  register(agent) {
    if (!agent || !text(agent.id, 120) || !Array.isArray(agent.capabilities) || typeof agent.execute !== "function") {
      throw new Error("Agent requires id, capabilities and execute()");
    }
    if (this.#agents.has(agent.id)) throw new Error("Agent already registered: " + agent.id);
    this.#agents.set(agent.id, Object.freeze({
      ...agent,
      capabilities: Object.freeze([...new Set(agent.capabilities.map(String))])
    }));
    return this;
  }

  get(agentId) {
    return this.#agents.get(agentId) || null;
  }

  find(capability) {
    return [...this.#agents.values()].filter(agent => agent.capabilities.includes(capability));
  }

  list() {
    return [...this.#agents.values()].map(({ id, capabilities }) => ({ id, capabilities: [...capabilities] }));
  }
}

function validatePlan(operations) {
  if (!Array.isArray(operations) || !operations.length) throw new Error("A non-empty operation plan is required");
  const byId = new Map();
  const idempotencyKeys = new Set();
  for (const operation of operations) {
    if (byId.has(operation.id)) throw new Error("Duplicate operation id: " + operation.id);
    if (idempotencyKeys.has(operation.idempotencyKey)) throw new Error("Duplicate idempotency key: " + operation.idempotencyKey);
    idempotencyKeys.add(operation.idempotencyKey);
    byId.set(operation.id, operation);
  }
  for (const operation of operations) {
    for (const dependency of operation.dependencies) {
      if (!byId.has(dependency)) throw new Error("Unknown dependency " + dependency + " for " + operation.id);
      if (dependency === operation.id) throw new Error("Operation cannot depend on itself: " + operation.id);
    }
  }
  const visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error("Operation dependency cycle detected");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of byId.get(id).dependencies) visit(dep);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  return byId;
}

async function emit(event, handlers) {
  if (handlers.onEvent) await handlers.onEvent(event);
  if (handlers.saveOperation && event.operation) await handlers.saveOperation(event.operation);
}

async function executeOne(operation, registry, options, completedKeys) {
  const agent = registry.get(operation.agentId);
  if (!agent) return transitionOperation(operation, "failed", { error: "Assigned agent is not registered" });
  if (!agent.capabilities.includes(operation.capability)) {
    return transitionOperation(operation, "failed", { error: "Agent does not possess capability " + operation.capability });
  }
  if (completedKeys.has(operation.idempotencyKey)) {
    return transitionOperation(operation, "failed", { error: "Duplicate idempotency key; operation was not executed" });
  }

  const grant = options.grants?.[operation.id] ?? null;
  const permission = evaluatePermission(
    { type: operation.actionType },
    options.policy || {},
    grant,
    options.counters || null
  );
  if (permission.decision === "blocked") {
    const ready = transitionOperation(operation, "ready");
    return transitionOperation(ready, "blocked", { error: permission.reason, permission });
  }

  const grantValid = permission.tier !== "L3" || (
    !!grant &&
    grant.action_type === operation.actionType &&
    grant.revoked !== true &&
    (!grant.expires_at || (Number.isFinite(Date.parse(grant.expires_at)) && Date.parse(grant.expires_at) >= Date.now()))
  );
  const requiresApproval = operation.permission !== "read" ||
    permission.decision === "approval_required" ||
    permission.tier === "L3";
  const approved = options.approvedOperationIds?.has(operation.id) === true;
  if (!grantValid || (requiresApproval && !approved)) {
    const ready = transitionOperation(operation, "ready");
    return transitionOperation(ready, "awaiting_approval", {
      error: !grantValid
        ? "A valid action-specific constitutional grant and per-operation approval are required"
        : permission.reason,
      permission
    });
  }
  const requiresValidityEnvelope = operation.permission === "external" || !!operation.decisionValidityEnvelope;
  if (requiresValidityEnvelope) {
    if (!operation.decisionValidityEnvelope) {
      const ready = transitionOperation(operation, "ready");
      return transitionOperation(ready, "blocked", { error: "External operation has no decision validity envelope" });
    }
    const envelopeOperation = operation.decisionValidityEnvelope.operation;
    if (
      envelopeOperation?.id !== operation.id ||
      envelopeOperation?.actionType !== operation.actionType ||
      envelopeOperation?.resourceScope !== operation.resourceScope ||
      envelopeOperation?.idempotencyKey !== operation.idempotencyKey
    ) {
      const ready = transitionOperation(operation, "ready");
      return transitionOperation(ready, "blocked", {
        error: "Decision validity envelope does not match the operation identity, scope or idempotency key"
      });
    }
    let validity;
    try {
      validity = validateDecisionValidityEnvelope(
        operation.decisionValidityEnvelope,
        options.decisionValidityContext || {}
      );
    } catch (error) {
      const ready = transitionOperation(operation, "ready");
      return transitionOperation(ready, "blocked", {
        error: "Decision validity check failed closed: " + text(error?.message || "invalid envelope", 300)
      });
    }
    if (!validity.valid) {
      const ready = transitionOperation(operation, "ready");
      return transitionOperation(ready, "blocked", {
        error: "Decision is no longer valid: " + validity.reasons.join(", "),
        decisionValidity: validity
      });
    }
  }

  if (permission.decision !== "execute" && permission.decision !== "approval_required") {
    const ready = transitionOperation(operation, "ready");
    return transitionOperation(ready, "blocked", { error: "Permission engine did not authorise execution", permission });
  }

  let running = transitionOperation(operation, "ready");
  running = transitionOperation(running, "running");
  await emit({ type: "operation.started", operation: running }, options);
  try {
    const result = await agent.execute({
      operation: structuredClone(running),
      context: options.context || {},
      getDependencyResult: id => options.results.get(id) ?? null
    });
    const verification = await options.verify({
      operation: structuredClone(running),
      result,
      context: options.context || {}
    });
    if (!verification || verification.verified !== true || !Array.isArray(verification.evidence) || !verification.evidence.length) {
      return transitionOperation(running, "failed", {
        result: result ?? null,
        error: text(verification?.reason || "Verification failed or returned no evidence", 500)
      });
    }
    completedKeys.add(operation.idempotencyKey);
    return transitionOperation(running, "completed", {
      result: result ?? null,
      evidence: structuredClone(verification.evidence)
    });
  } catch (error) {
    return transitionOperation(running, "failed", { error: text(error?.message || "Agent execution failed", 500) });
  }
}

export async function runMicroOperationPlan({
  operations,
  registry,
  context = {},
  verify,
  approvals = [],
  concurrency = 3,
  onEvent,
  saveOperation,
  policy = {},
  grants = {},
  counters = null,
  decisionValidityContext = null
} = {}) {
  if (!(registry instanceof AgentRegistry)) throw new Error("A valid AgentRegistry is required");
  if (typeof verify !== "function") throw new Error("A verification function is required");
  const byId = validatePlan(operations);
  const limit = Math.max(1, Math.min(10, Number.isInteger(concurrency) ? concurrency : 3));
  const approvedOperationIds = new Set(approvals.map(String));
  const results = new Map();
  const completedKeys = new Set();
  const handlers = { onEvent, saveOperation, context, verify, approvedOperationIds, results, policy, grants, counters, decisionValidityContext };

  for (const operation of operations) {
    if (operation.status !== "proposed") throw new Error("New plans must contain proposed operations only");
  }

  const pending = new Set(byId.keys());
  while (pending.size) {
    let progressed = false;
    const ready = [];
    for (const id of pending) {
      const operation = byId.get(id);
      const deps = operation.dependencies.map(dep => results.get(dep));
      if (deps.some(dep => dep && ["failed", "blocked", "awaiting_approval", "cancelled", "escalated"].includes(dep.status))) {
        const blocked = transitionOperation(operation, "ready");
        const final = transitionOperation(blocked, "blocked", { error: "A required dependency did not complete" });
        results.set(id, final);
        pending.delete(id);
        await emit({ type: "operation.blocked", operation: final }, handlers);
        progressed = true;
      } else if (deps.every(dep => dep?.status === "completed")) {
        ready.push(operation);
      }
    }

    for (let i = 0; i < ready.length; i += limit) {
      const batch = ready.slice(i, i + limit);
      const settled = await Promise.all(batch.map(operation => executeOne(operation, registry, handlers, completedKeys)));
      for (let j = 0; j < batch.length; j++) {
        const operation = settled[j];
        results.set(operation.id, operation);
        pending.delete(operation.id);
        await emit({ type: "operation." + operation.status, operation }, handlers);
      }
      progressed = true;
    }
    if (!progressed) throw new Error("Plan scheduler stalled; unresolved dependency graph");
  }

  const ordered = operations.map(operation => results.get(operation.id));
  const counts = Object.fromEntries(["completed", "failed", "blocked", "awaiting_approval"].map(
    status => [status, ordered.filter(item => item.status === status).length]
  ));
  const status = counts.failed || counts.blocked ? (counts.completed ? "partial_failure" : "failed")
    : counts.awaiting_approval ? (counts.completed ? "awaiting_approval" : "awaiting_approval")
    : "completed";
  return { status, operations: ordered, counts };
}
