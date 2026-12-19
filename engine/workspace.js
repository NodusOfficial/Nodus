// Vishn AI workspace sales operations — deterministic validation, metrics and reporting.
// Pure functions only: no I/O, no clocks (timestamps are injected), no Cloudflare APIs.
// Tenant identity is never an input here; callers pass rows already scoped to a workspace.

export const WORKSPACE_STAGES = ["new", "qualified", "contacted", "pilot", "proposal", "negotiation", "won", "lost"];
export const ACTIVE_STAGES = ["new", "qualified", "contacted", "pilot", "proposal", "negotiation"];
export const WORKSPACE_EVENT_TYPES = ["note", "call", "email", "meeting", "stage_change", "system"];
export const CONTACT_EVENT_TYPES = ["call", "email", "meeting"];
export const TASK_PRIORITIES = ["low", "normal", "high", "urgent"];
export const TASK_STATUSES = ["open", "in_progress", "waiting", "done", "cancelled"];
export const MEMORY_KINDS = ["fact", "assumption", "forecast", "practice"];
export const RECOMMENDATION_DECISIONS = ["approve", "dismiss"];
const CURRENCIES = new Set(["USD", "EUR", "GBP", "INR", "AUD", "CAD", "CHF", "SGD", "AED", "JPY"]);
const DAY = 86400000;

function text(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function isoDateOrNull(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const n = Date.parse(raw);
  if (!Number.isFinite(n)) return undefined; // present but invalid
  return new Date(n).toISOString();
}

function daysBetween(fromIso, toIso) {
  const a = Date.parse(fromIso), b = Date.parse(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.floor((b - a) / DAY);
}

// ---------------------------------------------------------------------------
// Lead validation
// ---------------------------------------------------------------------------

// Returns {ok:true, entry, adjustments[]} or {ok:false, errors[]}.
// entry.company is required on create; on update (partial) any subset is allowed.
export function validateLeadInput(input = {}, { partial = false } = {}) {
  const errors = [], adjustments = [];
  const entry = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(input, key);

  if (!partial || has("company")) {
    const company = text(input.company, 160);
    if (!company) errors.push("company is required");
    else entry.company = company;
  }
  if (has("contact_name") || !partial) entry.contact_name = text(input.contact_name, 120);
  if (has("contact_email") || !partial) {
    const email = text(input.contact_email, 254).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("contact_email must be a valid email address");
    else entry.contact_email = email;
  }
  if (has("contact_phone") || !partial) entry.contact_phone = text(input.contact_phone, 40);
  if (has("stage") || !partial) {
    const stage = text(input.stage, 24).toLowerCase() || "new";
    if (!WORKSPACE_STAGES.includes(stage)) errors.push("stage must be one of " + WORKSPACE_STAGES.join(", "));
    else entry.stage = stage;
  }
  if (has("deal_value") || !partial) {
    const raw = input.deal_value;
    if (raw === "" || raw === null || raw === undefined) entry.deal_value = 0;
    else {
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0 || value > 1_000_000_000) errors.push("deal_value must be a number between 0 and 1,000,000,000");
      else {
        entry.deal_value = Math.round(value * 100) / 100;
        if (entry.deal_value === 0 && value !== 0) adjustments.push("deal_value rounded to 2 decimal places");
      }
    }
  }
  if (has("currency") || !partial) {
    const currency = text(input.currency, 3).toUpperCase() || "USD";
    if (!CURRENCIES.has(currency)) errors.push("currency must be one of " + [...CURRENCIES].join(", "));
    else entry.currency = currency;
  }
  if (has("next_follow_up_at")) {
    const parsed = isoDateOrNull(input.next_follow_up_at);
    if (parsed === undefined) errors.push("next_follow_up_at must be a valid date");
    else entry.next_follow_up_at = parsed || "";
  }
  if (has("next_action")) entry.next_action = text(input.next_action, 300);
  if (has("lost_reason")) entry.lost_reason = text(input.lost_reason, 300);
  if (has("source") || !partial) entry.source = text(input.source, 60) || "manual";

  if (entry.stage === "lost" && !entry.lost_reason && !partial) {
    adjustments.push("Lost opportunities should record a lost_reason; it can still be added later");
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, entry, adjustments };
}

// ---------------------------------------------------------------------------
// Task validation
// ---------------------------------------------------------------------------

export function validateTaskInput(input = {}, { partial = false } = {}) {
  const errors = [], entry = {};
  const has = (key) => Object.prototype.hasOwnProperty.call(input, key);
  if (!partial) {
    const title = text(input.title, 200);
    if (!title) errors.push("title is required");
    else entry.title = title;
  } else if (has("title")) {
    const title = text(input.title, 200);
    if (!title) errors.push("title cannot be empty");
    else entry.title = title;
  }
  if (has("description") || !partial) entry.description = text(input.description, 4000);
  if (has("priority") || !partial) {
    const priority = text(input.priority, 12).toLowerCase() || "normal";
    if (!TASK_PRIORITIES.includes(priority)) errors.push("priority must be one of " + TASK_PRIORITIES.join(", "));
    else entry.priority = priority;
  }
  if (has("status")) {
    const status = text(input.status, 16).toLowerCase();
    if (!TASK_STATUSES.includes(status)) errors.push("status must be one of " + TASK_STATUSES.join(", "));
    else entry.status = status;
  }
  if (has("due_at")) {
    const parsed = isoDateOrNull(input.due_at);
    if (parsed === undefined) errors.push("due_at must be a valid date");
    else entry.due_at = parsed || "";
  }
  if (has("lead_id")) entry.lead_id = text(input.lead_id, 64) || null;
  if (errors.length) return { ok: false, errors };
  return { ok: true, entry, adjustments: [] };
}

// ---------------------------------------------------------------------------
// Event (communications/activity log) validation
// ---------------------------------------------------------------------------

export function validateEventInput(input = {}) {
  const errors = [], entry = {};
  const eventType = text(input.event_type, 16).toLowerCase();
  if (!WORKSPACE_EVENT_TYPES.includes(eventType)) errors.push("event_type must be one of " + WORKSPACE_EVENT_TYPES.join(", "));
  else entry.event_type = eventType;
  const subject = text(input.subject, 200);
  if (!subject) errors.push("subject is required");
  else entry.subject = subject;
  entry.body = text(input.body, 4000);
  if (hasOwnProperty.call(input, "lead_id")) {
    const leadId = text(input.lead_id, 64);
    entry.lead_id = leadId || null;
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, entry, adjustments: [] };
}

// ---------------------------------------------------------------------------
// Business memory validation — mirrors engine/memory.js no-fabrication rules
// in a workspace-scoped form: facts need a checkable source reference,
// forecasts need a horizon, and confidence is clamped.
// ---------------------------------------------------------------------------

export function validateMemoryInput(input = {}, nowIso = new Date().toISOString()) {
  const errors = [], adjustments = [];
  const kind = text(input.kind, 16).toLowerCase();
  const subject = text(input.subject, 300);
  const content = text(input.content, 4000);
  const sourceRef = text(input.source_ref, 500);
  const validUntil = text(input.valid_until, 40);
  const confidenceRaw = input.confidence === "" || input.confidence === undefined || input.confidence === null ? 0.5 : Number(input.confidence);
  if (!MEMORY_KINDS.includes(kind)) errors.push("kind must be one of " + MEMORY_KINDS.join(", "));
  if (!subject) errors.push("subject is required");
  if (!content) errors.push("content is required");
  if (!Number.isFinite(confidenceRaw)) errors.push("confidence must be a number between 0 and 1");
  if (kind === "fact" && !sourceRef) errors.push("facts require a source_ref so the claim can be checked");
  if (validUntil && Number.isNaN(Date.parse(validUntil))) errors.push("valid_until must be a valid date");
  if (kind === "forecast" && !validUntil) errors.push("forecasts require valid_until (projection horizon)");
  if (errors.length) return { ok: false, errors };
  if (Number.isFinite(confidenceRaw) && (confidenceRaw < 0 || confidenceRaw > 1)) adjustments.push("confidence clamped to the 0-1 range");
  if (kind === "fact" && confidenceRaw < 0.8) adjustments.push("Recorded as a fact, but a low confidence score suggests an assumption may be the more honest kind");
  return {
    ok: true, adjustments,
    entry: {
      kind, subject, content, source_ref: sourceRef,
      confidence: Math.round(Math.max(0, Math.min(1, confidenceRaw)) * 100) / 100,
      valid_until: validUntil ? new Date(Date.parse(validUntil)).toISOString() : "",
      status: "active", created_at: nowIso, updated_at: nowIso
    }
  };
}

// ---------------------------------------------------------------------------
// Agent settings validation
// ---------------------------------------------------------------------------

export function DEFAULT_AGENT_SETTINGS() {
  return { agent_enabled: 1, stale_after_days: 7, auto_create_tasks: 0 };
}

export function validateAgentSettings(input = {}) {
  const errors = [], entry = {};
  const enabled = input.agent_enabled === undefined ? 1 : Number(input.agent_enabled);
  if (![0, 1].includes(enabled)) errors.push("agent_enabled must be 0 or 1");
  else entry.agent_enabled = enabled;
  const stale = input.stale_after_days === undefined ? 7 : Number(input.stale_after_days);
  if (!Number.isInteger(stale) || stale < 3 || stale > 60) errors.push("stale_after_days must be an integer between 3 and 60");
  else entry.stale_after_days = stale;
  const auto = input.auto_create_tasks === undefined ? 0 : Number(input.auto_create_tasks);
  if (![0, 1].includes(auto)) errors.push("auto_create_tasks must be 0 or 1");
  else entry.auto_create_tasks = auto;
  if (errors.length) return { ok: false, errors };
  return { ok: true, entry, adjustments: [] };
}

// ---------------------------------------------------------------------------
// Deterministic workspace summary — the sales overview metrics.
// Currencies are never summed across each other.
// ---------------------------------------------------------------------------

export function summarizeSales({ leads = [], tasks = [], recommendations = [], agentRuns = [], nowIso = new Date().toISOString() } = {}) {
  const now = nowIso;
  const byStage = Object.fromEntries(WORKSPACE_STAGES.map(s => [s, 0]));
  const pipelineValue = new Map();
  const wonValue = new Map();
  let overdueFollowUps = 0, upcomingFollowUps = 0, staleActive = 0, missingNextStep = 0, knownValue = 0, unknownValue = 0;

  for (const lead of leads) {
    const stage = WORKSPACE_STAGES.includes(lead.stage) ? lead.stage : "new";
    byStage[stage] += 1;
    const value = Number(lead.deal_value);
    const currency = String(lead.currency || "USD").toUpperCase();
    if (stage === "won" || stage === "lost") {
      if (stage === "won" && Number.isFinite(value) && value > 0) {
        wonValue.set(currency, (wonValue.get(currency) || 0) + Math.round(value * 100) / 100);
      }
      continue;
    }
    if (Number.isFinite(value) && value > 0) {
      knownValue += 1;
      pipelineValue.set(currency, (pipelineValue.get(currency) || 0) + Math.round(value * 100) / 100);
    } else unknownValue += 1;
    const due = Date.parse(lead.next_follow_up_at || "");
    if (Number.isFinite(due)) {
      if (due < Date.parse(now)) overdueFollowUps += 1;
      else if (due < Date.parse(now) + 7 * DAY) upcomingFollowUps += 1;
    }
    const lastActivity = Math.max(Date.parse(lead.last_contacted_at || "") || 0, Date.parse(lead.updated_at || "") || 0);
    if (Number.isFinite(lastActivity) && Date.parse(now) - lastActivity >= 14 * DAY) staleActive += 1;
    if (!lead.next_follow_up_at && !lead.next_action) missingNextStep += 1;
  }
  const closed = byStage.won + byStage.lost;
  const tasksOpen = tasks.filter(t => ["open", "in_progress", "waiting"].includes(t.status)).length;
  const tasksDone = tasks.filter(t => t.status === "done").length;
  const overdueTasks = tasks.filter(t => t.due_at && Date.parse(t.due_at) < Date.parse(now) && ["open", "in_progress", "waiting"].includes(t.status)).length;
  const pendingApprovals = recommendations.filter(r => r.status === "proposed").length;
  const lastRun = agentRuns.length ? agentRuns.map(r => r.created_at).sort().at(-1) : null;

  return {
    generated_at: now,
    leads: {
      total: leads.length,
      active: ACTIVE_STAGES.reduce((sum, s) => sum + byStage[s], 0),
      by_stage: byStage,
      won: byStage.won,
      lost: byStage.lost,
      closed,
      win_rate: closed > 0 ? Math.round((byStage.won / closed) * 100) / 100 : null,
      overdue_follow_ups: overdueFollowUps,
      upcoming_follow_ups: upcomingFollowUps,
      stale_active: staleActive,
      missing_next_steps: missingNextStep,
      valued_opportunities: knownValue,
      unvalued_opportunities: unknownValue
    },
    pipeline_value_by_currency: Object.fromEntries([...pipelineValue.entries()].map(([c, v]) => [c, Math.round(v * 100) / 100])),
    won_value_by_currency: Object.fromEntries([...wonValue.entries()].map(([c, v]) => [c, Math.round(v * 100) / 100])),
    tasks: { open: tasksOpen, done: tasksDone, overdue: overdueTasks, total: tasks.length },
    agent: { pending_recommendations: pendingApprovals, last_analysis_at: lastRun, runs: agentRuns.length }
  };
}

// ---------------------------------------------------------------------------
// Deterministic workspace report — analytics over real records only.
// ---------------------------------------------------------------------------

export function buildReport({ leads = [], events = [], tasks = [], nowIso = new Date().toISOString() } = {}) {
  const now = Date.parse(nowIso);
  const windowOf = (days) => now - days * DAY;
  const createdIn = (days) => leads.filter(l => Date.parse(l.created_at || "") >= windowOf(days)).length;
  const wonIn = (days) => leads.filter(l => l.stage === "won" && Date.parse(l.updated_at || "") >= windowOf(days));
  const lostIn = (days) => leads.filter(l => l.stage === "lost" && Date.parse(l.updated_at || "") >= windowOf(days)).length;
  const byCurrency = (rows) => {
    const map = new Map();
    for (const row of rows) {
      const value = Number(row.deal_value);
      if (!Number.isFinite(value) || value <= 0) continue;
      const currency = String(row.currency || "USD").toUpperCase();
      map.set(currency, (map.get(currency) || 0) + Math.round(value * 100) / 100);
    }
    return Object.fromEntries([...map.entries()].map(([c, v]) => [c, Math.round(v * 100) / 100]));
  };
  const contactsIn = (days) => events.filter(e => CONTACT_EVENT_TYPES.includes(e.event_type) && Date.parse(e.created_at || "") >= windowOf(days)).length;
  const tasksDoneIn = (days) => tasks.filter(t => t.status === "done" && Date.parse(t.updated_at || "") >= windowOf(days)).length;

  // Follow-up compliance: of the follow-ups that came due in the window, how many were
  // followed by a recorded contact or stage change afterwards?
  const dueInWindow = leads.filter(l => {
    const due = Date.parse(l.next_follow_up_at || "");
    if (!Number.isFinite(due) || due < windowOf(30) || due > now) return false;
    return ACTIVE_STAGES.includes(l.stage) || ["won", "lost"].includes(l.stage);
  });
  const complied = dueInWindow.filter(l => {
    const due = Date.parse(l.next_follow_up_at);
    const lastContact = Date.parse(l.last_contacted_at || "") || 0;
    const stageChanged = Date.parse(l.updated_at || "") || 0;
    return Math.max(lastContact, stageChanged) >= due;
  }).length;

  const funnel = Object.fromEntries(ACTIVE_STAGES.map(s => [s, leads.filter(l => l.stage === s).length]));

  const thirty = { new_leads: createdIn(30), won: wonIn(30).length, lost: lostIn(30), won_value_by_currency: byCurrency(wonIn(30)), contacts: contactsIn(30), tasks_completed: tasksDoneIn(30) };
  const ninety = { new_leads: createdIn(90), won: wonIn(90).length, lost: lostIn(90), won_value_by_currency: byCurrency(wonIn(90)), contacts: contactsIn(90), tasks_completed: tasksDoneIn(90) };
  const closed = leads.filter(l => ["won", "lost"].includes(l.stage)).length;

  return {
    generated_at: nowIso,
    windows: { last_30_days: thirty, last_90_days: ninety },
    funnel_by_stage: funnel,
    follow_up_compliance: {
      came_due_last_30_days: dueInWindow.length,
      met_after_due: complied,
      rate: dueInWindow.length ? Math.round((complied / dueInWindow.length) * 100) / 100 : null
    },
    conversion: {
      closed_total: closed,
      won_total: leads.filter(l => l.stage === "won").length,
      win_rate: closed > 0 ? Math.round((leads.filter(l => l.stage === "won").length / closed) * 100) / 100 : null
    },
    note: "All figures are computed deterministically from records in this workspace. No estimates are included."
  };
}

// Stage transition guard: valid forward/backward moves and required reason on loss.
export function stageTransition(fromStage, toStage, lostReason = "") {
  if (!WORKSPACE_STAGES.includes(toStage)) return { ok: false, error: "target stage is not valid" };
  if (toStage === "lost" && !String(lostReason || "").trim()) return { ok: false, error: "a lost_reason is required when an opportunity is marked lost" };
  if (fromStage === toStage) return { ok: true, changed: false };
  return { ok: true, changed: true, from: fromStage, to: toStage };
}

export function daysOverdue(dateIso, nowIso = new Date().toISOString()) {
  const d = daysBetween(dateIso, nowIso);
  return d === null ? null : Math.max(0, d);
}

export const WORKSPACE_EXPORTS = {
  WORKSPACE_STAGES, ACTIVE_STAGES, WORKSPACE_EVENT_TYPES, CONTACT_EVENT_TYPES, TASK_PRIORITIES, TASK_STATUSES, MEMORY_KINDS, RECOMMENDATION_DECISIONS,
  validateLeadInput, validateTaskInput, validateEventInput, validateMemoryInput, validateAgentSettings, DEFAULT_AGENT_SETTINGS,
  summarizeSales, buildReport, stageTransition, daysOverdue
};
