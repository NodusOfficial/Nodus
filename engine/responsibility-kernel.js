/**
 * Responsibility kernel — deterministic control over persistent business objectives.
 *
 * This module owns contract validation, state-gap evaluation, bounded action planning,
 * approval gating and outcome verification. It does not invent evidence, execute
 * external side effects, or treat a proposed action as a completed operation.
 */

const STATUSES = new Set(["active", "blocked", "awaiting_approval", "completed", "failed", "cancelled"]);
const OPERATORS = new Set(["equals", "not_equals", "gte", "lte", "exists", "not_exists"]);
const VERIFICATION_TYPES = new Set(["state", "provider_confirmation", "document", "human"]);
const ACTION_CLASSES = new Set(["read", "prepare", "external_write", "financial", "destructive"]);

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const clean = (value, max = 500) => typeof value === "string" ? value.trim().slice(0, max) : "";
const clone = value => structuredClone(value);
const at = value => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("A valid timestamp is required.");
  return date.toISOString();
};

function getPath(object, path) {
  return String(path).split(".").reduce((value, key) => value == null ? undefined : value[key], object);
}

function compare(actual, operator, expected) {
  switch (operator) {
    case "equals": return actual === expected;
    case "not_equals": return actual !== expected;
    case "gte": return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "lte": return typeof actual === "number" && typeof expected === "number" && actual <= expected;
    case "exists": return actual !== undefined && actual !== null && actual !== "";
    case "not_exists": return actual === undefined || actual === null || actual === "";
    default: throw new Error("Unsupported criterion operator: " + operator);
  }
}

export function createResponsibility(input, now = new Date()) {
  if (!isObject(input)) throw new Error("Responsibility input must be an object.");
  const id = clean(input.id, 120);
  const organizationId = clean(input.organizationId, 120);
  const objective = clean(input.objective, 1000);
  if (!id || !organizationId || !objective) throw new Error("id, organizationId and objective are required.");
  if (!isObject(input.currentState) || !isObject(input.desiredState)) throw new Error("currentState and desiredState must be objects.");
  if (!Array.isArray(input.successCriteria) || input.successCriteria.length === 0) throw new Error("At least one success criterion is required.");
  if (!Array.isArray(input.allowedActions)) throw new Error("allowedActions must be an array.");
  if (!Array.isArray(input.requiredInputs) || !Array.isArray(input.evidenceIds) || !Array.isArray(input.constraints)) {
    throw new Error("requiredInputs, evidenceIds and constraints must be arrays.");
  }

  const criterionIds = new Set();
  const successCriteria = input.successCriteria.map((criterion, index) => {
    if (!isObject(criterion)) throw new Error("Each success criterion must be an object.");
    const criterionId = clean(criterion.id, 120);
    const path = clean(criterion.path, 200);
    const operator = clean(criterion.operator, 30);
    const verificationType = clean(criterion.verificationType, 40);
    if (!criterionId || !path || !OPERATORS.has(operator) || !VERIFICATION_TYPES.has(verificationType)) {
      throw new Error("Invalid success criterion at index " + index + ".");
    }
    if (criterionIds.has(criterionId)) throw new Error("Success criterion IDs must be unique.");
    criterionIds.add(criterionId);
    return { id: criterionId, description: clean(criterion.description, 500), path, operator, expected: criterion.expected ?? null, verificationType };
  });

  const actionIds = new Set();
  const allowedActions = input.allowedActions.map((action, index) => {
    if (!isObject(action)) throw new Error("Each allowed action must be an object.");
    const actionId = clean(action.id, 120);
    const actionClass = clean(action.actionClass, 40);
    if (!actionId || actionIds.has(actionId) || !ACTION_CLASSES.has(actionClass)) {
      throw new Error("Invalid or duplicate allowed action at index " + index + ".");
    }
    actionIds.add(actionId);
    return {
      id: actionId,
      actionClass,
      satisfies: Array.isArray(action.satisfies) ? action.satisfies.map(value => clean(value, 120)).filter(Boolean) : [],
      requiresApproval: action.requiresApproval !== false,
      maxAttempts: Math.max(1, Math.min(3, Number.isInteger(action.maxAttempts) ? action.maxAttempts : 1))
    };
  });

  return Object.freeze({
    id,
    organizationId,
    objective,
    currentState: clone(input.currentState),
    desiredState: clone(input.desiredState),
    requiredInputs: input.requiredInputs.map(value => clean(value, 200)).filter(Boolean),
    evidenceIds: [...new Set(input.evidenceIds.map(value => clean(value, 160)).filter(Boolean))],
    constraints: input.constraints.map(value => clean(value, 500)).filter(Boolean),
    allowedActions,
    approvalPolicyId: clean(input.approvalPolicyId, 120) || "default-deny-external",
    successCriteria,
    failureCriteria: Array.isArray(input.failureCriteria) ? clone(input.failureCriteria) : [],
    status: "active",
    operationIds: [],
    outcomeIds: [],
    events: [{ id: id + ":event:1", type: "responsibility_created", at: at(now), data: { objective } }],
    createdAt: at(now),
    updatedAt: at(now),
    version: 1
  });
}

export function observeResponsibility(responsibility, observation, evidenceIds = [], now = new Date()) {
  if (!responsibility?.id || !isObject(observation)) throw new Error("A responsibility and object observation are required.");
  const observedEvidence = [...new Set(evidenceIds.map(value => clean(value, 160)).filter(Boolean))];
  const criteria = responsibility.successCriteria.map(criterion => {
    const actual = getPath(observation, criterion.path);
    return {
      criterionId: criterion.id,
      actual: actual === undefined ? null : actual,
      expected: criterion.expected,
      operator: criterion.operator,
      satisfied: compare(actual, criterion.operator, criterion.expected),
      verificationType: criterion.verificationType,
      evidenceIds: observedEvidence
    };
  });
  return Object.freeze({
    responsibilityId: responsibility.id,
    observedAt: at(now),
    state: clone(observation),
    evidenceIds: observedEvidence,
    criteria,
    satisfiedCount: criteria.filter(item => item.satisfied).length,
    unmetCount: criteria.filter(item => !item.satisfied).length,
    complete: criteria.every(item => item.satisfied) && observedEvidence.length > 0
  });
}

export function planResponsibility(responsibility, observation, { maxOperations = 5 } = {}) {
  if (!responsibility?.id || !observation?.responsibilityId || observation.responsibilityId !== responsibility.id) {
    throw new Error("Observation does not belong to this responsibility.");
  }
  if (!Number.isInteger(maxOperations) || maxOperations < 1 || maxOperations > 10) throw new Error("maxOperations must be between 1 and 10.");
  if (observation.complete) return { responsibilityId: responsibility.id, status: "ready_to_verify", operations: [], unmetCriteria: [] };

  const unmetCriteria = observation.criteria.filter(item => !item.satisfied);
  const operations = [];
  const covered = new Set();
  for (const criterion of unmetCriteria) {
    const action = responsibility.allowedActions.find(candidate => candidate.satisfies.includes(criterion.criterionId));
    if (!action || covered.has(action.id)) continue;
    if (operations.length >= maxOperations) break;
    covered.add(action.id);
    operations.push({
      id: responsibility.id + ":op:" + action.id + ":" + (responsibility.version + 1),
      actionId: action.id,
      actionClass: action.actionClass,
      criterionIds: action.satisfies.filter(id => unmetCriteria.some(item => item.criterionId === id)),
      requiresApproval: action.requiresApproval || ["external_write", "financial", "destructive"].includes(action.actionClass),
      status: "proposed",
      attempt: 0,
      idempotencyKey: responsibility.id + ":" + action.id + ":" + responsibility.version
    });
  }
  return {
    responsibilityId: responsibility.id,
    status: operations.length ? (operations.some(item => item.requiresApproval) ? "awaiting_approval" : "ready_to_execute") : "blocked",
    operations,
    unmetCriteria: unmetCriteria.map(item => item.criterionId)
  };
}

export function recordOperationResult(responsibility, operation, result, now = new Date()) {
  if (!responsibility?.id || !isObject(operation) || !isObject(result)) throw new Error("Responsibility, operation and result are required.");
  if (!responsibility.allowedActions.some(action => action.id === operation.actionId)) throw new Error("Operation is outside the responsibility allowlist.");
  if (operation.requiresApproval && result.approved !== true) throw new Error("Operation requires explicit approval before execution.");
  if (result.success === true && !clean(result.executionId, 160)) throw new Error("Successful execution requires an external or internal execution ID.");
  const status = result.success === true ? "executed" : "failed";
  const event = {
    id: responsibility.id + ":event:" + (responsibility.events.length + 1),
    type: "operation_" + status,
    at: at(now),
    data: {
      operationId: operation.id,
      actionId: operation.actionId,
      executionId: clean(result.executionId, 160) || null,
      errorCode: clean(result.errorCode, 100) || null,
      idempotencyKey: operation.idempotencyKey
    }
  };
  return {
    ...clone(responsibility),
    status: result.success === true ? "active" : "blocked",
    operationIds: [...responsibility.operationIds, operation.id],
    events: [...responsibility.events, event],
    updatedAt: event.at,
    version: responsibility.version + 1
  };
}

export function verifyResponsibility(responsibility, observation, now = new Date()) {
  if (!responsibility?.id || observation?.responsibilityId !== responsibility.id) throw new Error("Verification observation does not belong to this responsibility.");
  const verified = observation.complete && observation.criteria.every(item => item.evidenceIds.length > 0);
  const outcomeId = responsibility.id + ":outcome:" + (responsibility.outcomeIds.length + 1);
  const event = {
    id: responsibility.id + ":event:" + (responsibility.events.length + 1),
    type: verified ? "outcome_verified" : "outcome_not_verified",
    at: at(now),
    data: { outcomeId, satisfiedCount: observation.satisfiedCount, unmetCriteria: observation.criteria.filter(item => !item.satisfied).map(item => item.criterionId), evidenceIds: observation.evidenceIds }
  };
  return {
    ...clone(responsibility),
    status: verified ? "completed" : "active",
    outcomeIds: verified ? [...responsibility.outcomeIds, outcomeId] : responsibility.outcomeIds,
    events: [...responsibility.events, event],
    updatedAt: event.at,
    version: responsibility.version + 1,
    verification: { outcomeId, verified, observedAt: observation.observedAt, evidenceIds: observation.evidenceIds }
  };
}
