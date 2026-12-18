// NODUS Independent Agent Runtime
// Provider-neutral orchestration. Models propose; NODUS validates, schedules and owns state.
const TERMINAL = new Set(["succeeded","failed","blocked"]);
const SAFE_EFFECTS = new Set(["analysis","internal_artifact"]);

function plainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function serializable(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch { throw new Error("Agent output must be JSON-serializable"); }
}
function boundedText(value, limit) {
  if (typeof value !== "string") throw new Error("Objective must be text");
  const text = value.trim();
  if (!text || text.length > limit) throw new Error("Objective is empty or exceeds the configured limit");
  return text;
}

export function validateAgentPlan({tenantId, objective, tasks, registry}) {
  if (typeof tenantId !== "string" || !tenantId.trim()) throw new Error("Authenticated tenant identity is required");
  boundedText(objective, 4000);
  if (!Array.isArray(tasks) || tasks.length < 1 || tasks.length > 40) throw new Error("Plan must contain 1–40 tasks");
  const agents = registry instanceof Map ? registry : new Map(Object.entries(registry || {}));
  const byId = new Map();
  for (const task of tasks) {
    if (!plainObject(task)) throw new Error("Every task must be an object");
    const id = String(task.id || "");
    const agentKey = String(task.agent_key || "");
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(id) || byId.has(id)) throw new Error("Task IDs must be unique, valid identifiers");
    if (!agents.has(agentKey)) throw new Error("Unknown agent: " + agentKey);
    if (!SAFE_EFFECTS.has(task.effect || "analysis")) throw new Error("Agent plans cannot execute external side effects");
    const dependencies = task.depends_on === undefined ? [] : task.depends_on;
    if (!Array.isArray(dependencies) || dependencies.some(x => typeof x !== "string" || x === id)) throw new Error("Invalid task dependencies");
    byId.set(id, {...task, id, agent_key:agentKey, depends_on:[...new Set(dependencies)], effect:task.effect || "analysis"});
  }
  for (const task of byId.values()) for (const dependency of task.depends_on) {
    if (!byId.has(dependency)) throw new Error("Unknown dependency " + dependency + " in task " + task.id);
  }
  const visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error("Agent plan contains a dependency cycle");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of byId.get(id).depends_on) visit(dependency);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  return [...byId.values()];
}

export async function executeAgentPlan({
  tenantId, objective, context = {}, tasks, agents, maxConcurrency = 3,
  maxAttempts = 2, verifyOutput, onTask, onPlan, initialReceipts = [], clock = () => new Date()
} = {}) {
  const safeObjective = boundedText(objective, 4000);
  const registry = agents instanceof Map ? agents : new Map(Object.entries(agents || {}));
  const plan = validateAgentPlan({tenantId, objective:safeObjective, tasks, registry});
  if (typeof onPlan === "function") await onPlan(serializable(plan));
  const concurrency = Math.max(1, Math.min(8, Math.floor(maxConcurrency) || 1));
  const attemptsLimit = Math.max(1, Math.min(4, Math.floor(maxAttempts) || 1));
  const restored = new Map((Array.isArray(initialReceipts) ? initialReceipts : []).map(item => [String(item.task_id || ""), item]));
  const states = new Map(plan.map(task => {
    const saved = restored.get(task.id);
    const validCheckpoint = saved && saved.agent_key === task.agent_key && saved.status === "succeeded" &&
      plainObject(saved.output) && plainObject(saved.verification) && saved.verification.ok === true;
    return [task.id, validCheckpoint
      ? {task,status:"succeeded",attempts:Math.max(1,Math.floor(Number(saved.attempts)||1)),output:serializable(saved.output),verification:serializable(saved.verification),error:null,started_at:saved.started_at||null,completed_at:saved.completed_at||clock().toISOString()}
      : {task,status:"queued",attempts:0,output:null,verification:null,error:null}];
  }));
  const start = clock().toISOString();

  async function notify(state) {
    if (typeof onTask !== "function") return;
    await onTask(serializable({
      task_id:state.task.id,agent_key:state.task.agent_key,status:state.status,
      attempts:state.attempts,output:state.output,verification:state.verification,
      error:state.error,started_at:state.started_at || null,completed_at:state.completed_at || null
    }));
  }

  async function runOne(state) {
    const {task} = state;
    const agent = registry.get(task.agent_key);
    state.status = "running";
    state.started_at = state.started_at || clock().toISOString();
    await notify(state);
    while (state.attempts < attemptsLimit) {
      state.attempts += 1;
      let succeeded = false;
      try {
        const dependencyOutputs = Object.fromEntries(task.depends_on.map(id => [id, serializable(states.get(id).output)]));
        const result = await agent.run({
          tenant_id:tenantId, objective:safeObjective, context:serializable(context),
          task:serializable({id:task.id, agent_key:task.agent_key, input:task.input || {}, effect:task.effect}),
          dependencies:dependencyOutputs
        });
        const output = serializable(result);
        if (!plainObject(output)) throw new Error("Agent must return a JSON object");
        const verification = agent.verify
          ? await agent.verify({tenant_id:tenantId, objective:safeObjective, task, output, context, dependencies:dependencyOutputs})
          : verifyOutput ? await verifyOutput({tenant_id:tenantId, objective:safeObjective, task, output, context, dependencies:dependencyOutputs})
          : null;
        if (!plainObject(verification) || verification.ok !== true) {
          const reason = verification?.reason || "No independent verifier accepted this output";
          throw Object.assign(new Error(reason), {retryable:false});
        }
        state.output = serializable(verification.normalized_output ?? output);
        state.verification = serializable(verification);
        state.status = "succeeded";
        state.completed_at = clock().toISOString();
        succeeded = true;
      } catch (error) {
        state.error = String(error?.message || error).slice(0,500);
        if (error?.retryable === false || state.attempts >= attemptsLimit) break;
      }
      if (succeeded) {
        await notify(state);
        return;
      }
    }
    state.status = "failed";
    state.completed_at = clock().toISOString();
    await notify(state);
  }

  while ([...states.values()].some(state => !TERMINAL.has(state.status))) {
    for (const state of states.values()) {
      if (state.status !== "queued") continue;
      const dependencies = state.task.depends_on.map(id => states.get(id));
      if (dependencies.some(item => item.status === "failed" || item.status === "blocked")) {
        state.status = "blocked";
        state.error = "A required dependency did not succeed";
        state.completed_at = clock().toISOString();
        await notify(state);
      }
    }
    const ready = [...states.values()].filter(state => state.status === "queued" &&
      state.task.depends_on.every(id => states.get(id).status === "succeeded"));
    if (!ready.length) {
      if ([...states.values()].some(state => state.status === "queued")) throw new Error("Agent plan cannot make progress");
      break;
    }
    const results = await Promise.allSettled(ready.slice(0, concurrency).map(runOne));
    const rejected = results.find(result => result.status === "rejected");
    if (rejected) throw rejected.reason;
  }

  const receipts = [...states.values()].map(state => ({
    task_id:state.task.id, agent_key:state.task.agent_key, status:state.status,
    attempts:state.attempts, output:state.output, verification:state.verification,
    error:state.error, started_at:state.started_at || null, completed_at:state.completed_at || null
  }));
  const succeeded = receipts.filter(item => item.status === "succeeded").length;
  const failed = receipts.filter(item => item.status === "failed").length;
  const blocked = receipts.filter(item => item.status === "blocked").length;
  return {
    tenant_id:tenantId, objective:safeObjective,
    status:failed || blocked ? succeeded ? "partial_failure" : "failed" : "completed",
    started_at:start, completed_at:clock().toISOString(),
    task_count:receipts.length, succeeded, failed, blocked, receipts,
    authority:{external_side_effects_executed:false, outputs_require_independent_verification:true}
  };
}

export async function orchestrateObjective({tenantId, objective, context = {}, planner, planOverride, initialReceipts = [], agents, ...options} = {}) {
  let tasks = planOverride;
  if (tasks === undefined) {
    if (typeof planner !== "function") throw new Error("A NODUS planning function is required");
    const proposal = await planner({tenant_id:tenantId, objective:boundedText(objective,4000), context:serializable(context), agent_registry:[...(agents instanceof Map ? agents.keys() : Object.keys(agents || {}))]});
    if (!plainObject(proposal) || !Array.isArray(proposal.tasks)) throw new Error("Planner returned an invalid task graph");
    tasks = proposal.tasks;
  }
  return executeAgentPlan({tenantId, objective, context, tasks, agents, initialReceipts, ...options});
}
