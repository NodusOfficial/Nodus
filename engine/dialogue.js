const clean = value => typeof value === "string" ? value.trim() : "";
const lower = value => clean(value).toLocaleLowerCase("en");
const includesAny = (value, terms) => terms.some(term => value.includes(term));
const isoDate = value => {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : "date unavailable";
};
const countBy = (items, key) => items.reduce((counts, item) => {
  const value = clean(item?.[key]) || "unknown";
  counts[value] = (counts[value] || 0) + 1;
  return counts;
}, {});

function money(minor, currency) {
  if (!Number.isSafeInteger(Number(minor))) return "amount unavailable";
  const code = String(currency || "").toUpperCase();
  const zeroDecimal = new Set(["JPY", "KRW", "CLP", "VND", "ISK"]);
  const scale = zeroDecimal.has(code) ? 1 : 100;
  const value = Number(minor) / scale;
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code || "USD" }).format(value);
  } catch {
    return value.toFixed(zeroDecimal.has(code) ? 0 : 2) + " " + code;
  }
}

function workspaceCounts(responsibilities) {
  const counts = countBy(responsibilities, "status");
  return {
    total: responsibilities.length,
    active: counts.active || 0,
    blocked: counts.blocked || 0,
    awaiting_approval: counts.awaiting_approval || 0,
    completed: counts.completed || 0,
    failed: counts.failed || 0,
    cancelled: counts.cancelled || 0
  };
}

function response(intent, answer, options = {}) {
  return {
    engine: "vishn-independent-intelligence",
    mode: "model_free_native_dialogue",
    intent,
    answer,
    confidence: options.confidence ?? "high",
    evidence: options.evidence ?? [],
    limitations: options.limitations ?? [],
    suggested_next_step: options.suggested_next_step ?? null,
    generated_at: new Date().toISOString()
  };
}

/**
 * Native, model-free dialogue over Sesha's supplied operational state.
 *
 * This module does not pretend to be a trained general language model. It
 * resolves a deliberately bounded set of operational questions against
 * persisted records, cites the records it used, and says when evidence is
 * absent. It never treats its own previous answers as source evidence.
 */
export function respondToUser({ message, context = {} } = {}) {
  const query = clean(message);
  if (!query || query.length > 4000) {
    throw new Error("message must contain 1–4,000 characters.");
  }

  const q = lower(query);
  const responsibilities = Array.isArray(context.responsibilities) ? context.responsibilities : [];
  const assessments = Array.isArray(context.receivablesAssessments) ? context.receivablesAssessments : [];
  const latest = assessments[0] || null;
  const counts = workspaceCounts(responsibilities);

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)[!. ]*$/.test(q)) {
    return response("greeting", "Hello. I am Vishn, the intelligence behind Sesha. I can inspect the operational records currently connected to this workspace, explain findings, and help move supported work forward. What should I examine?");
  }

  if (includesAny(q, ["what can you do", "what do you do", "capabilities", "how can you help", "help me"])) {
    return response("capabilities",
      "I can currently work with the records connected to this Sesha workspace. The implemented workflows are: (1) prepare and verify a client proposal from a supplied request and confirmed business details; (2) reconcile invoice and payment CSV records; (3) identify overdue balances, unmatched payments and data exceptions; and (4) review recorded responsibilities, blockers and verified work. I do not yet have unrestricted access to external business systems or unrestricted general-language knowledge. I will identify missing evidence rather than invent it.",
      { limitations: ["No live accounting connector is configured by this runtime.", "External communications and consequential record changes require explicit approval."] }
    );
  }

  if (includesAny(q, ["receivable", "invoice", "payment", "collection", "unmatched", "outstanding", "balance", "accounts receivable"])) {
    if (!latest) {
      return response("receivables_unavailable", "There is no receivables assessment in this workspace yet. Upload an invoice CSV and a payment CSV, then run an assessment. I cannot infer balances without source records.", {
        evidence: [], suggested_next_step: "Open the source panel and assess invoice and payment CSV files."
      });
    }
    const invoices = Array.isArray(latest.invoices) ? latest.invoices : [];
    const overdue = invoices.filter(item => ["overdue", "partially_paid_overdue"].includes(item.status));
    const unmatched = Array.isArray(latest.unmatchedPayments) ? latest.unmatchedPayments : [];
    const exceptions = Array.isArray(latest.exceptions) ? latest.exceptions : [];
    const evidence = [
      { ref: "assessment:" + String(latest.id || "latest"), source: "sesha_receivables_assessment", observed_at: latest.generatedAt || null }
    ];
    const invoiceMatch = query.match(/\b(?:invoice|inv)(?:\s+|[:#]\s*)([a-z0-9_-]+)\b/i);
    if (invoiceMatch) {
      const invoice = invoices.find(item => lower(item.invoiceId) === lower(invoiceMatch[1]));
      if (!invoice) {
        return response("invoice_not_found", "I could not find invoice " + invoiceMatch[1] + " in the latest assessment. The assessment contains " + invoices.length + " invoice records.", {
          evidence, limitations: ["Only the latest saved assessment was searched."]
        });
      }
      return response("invoice_detail",
        "Invoice " + invoice.invoiceId + " is " + String(invoice.status).replaceAll("_", " ") +
        ". Outstanding: " + money(invoice.outstandingMinor, invoice.currency) +
        ". Due date: " + isoDate(invoice.dueDate) +
        ". Matched payments: " + (invoice.paymentIds?.length || 0) + ".",
        { evidence: [...evidence, { ref: "invoice:" + invoice.invoiceId, source: "receivables_assessment" }] }
      );
    }
    if (includesAny(q, ["unmatched", "unallocated", "not matched"])) {
      return response("unmatched_payments",
        unmatched.length
          ? "The latest assessment contains " + unmatched.length + " unmatched payment(s): " + unmatched.slice(0, 12).map(item => String(item.paymentId) + " (" + String(item.reason).replaceAll("_", " ") + ")").join("; ") + (unmatched.length > 12 ? "; and " + (unmatched.length - 12) + " more." : ".")
          : "The latest assessment contains no unmatched payments.",
        { evidence, suggested_next_step: unmatched.length ? "Review payment references and customer/currency identity before allocating any payment." : null }
      );
    }
    if (includesAny(q, ["overdue", "late", "past due"])) {
      return response("overdue_receivables",
        overdue.length
          ? overdue.length + " invoice(s) are overdue or partially paid and overdue: " + overdue.slice(0, 12).map(item => item.invoiceId + " (" + money(item.outstandingMinor, item.currency) + ", due " + isoDate(item.dueDate) + ")").join("; ") + (overdue.length > 12 ? "; and " + (overdue.length - 12) + " more." : ".")
          : "The latest assessment contains no overdue invoices.",
        { evidence, suggested_next_step: overdue.length ? "Review the listed invoices against the source ledger before taking collection action." : null }
      );
    }
    const currencyTotals = Object.entries(latest.totals || {}).map(([currency, total]) =>
      currency + ": " + money(total.outstandingMinor, currency) + " outstanding, " + money(total.overdueMinor, currency) + " overdue"
    );
    return response("receivables_summary",
      "Latest receivables assessment (" + isoDate(latest.asOf || latest.generatedAt) + "): " +
      invoices.length + " invoices, " + overdue.length + " overdue or partially paid overdue, " +
      unmatched.length + " unmatched payments and " + exceptions.length + " exceptions. " +
      (currencyTotals.length ? "Balances by currency: " + currencyTotals.join("; ") + "." : "No currency totals were recorded."),
      { evidence, suggested_next_step: exceptions.length ? "Inspect exceptions before changing any ledger records." : null,
        limitations: latest.verification?.limitations || ["This assessment does not independently prove bank settlement or source-system completeness."] }
    );
  }

  if (includesAny(q, ["responsibilit", "task", "work", "blocked", "approval", "completed", "workspace", "activity", "status", "what is happening"])) {
    const idMatch = query.match(/\b[a-f0-9]{8}-[a-f0-9-]{27,}\b/i);
    const named = responsibilities.find(item => idMatch && item.id === idMatch[0]) ||
      responsibilities.find(item => lower(item.title).split(/\W+/).filter(token => token.length > 3).some(token => q.includes(token)));
    if (includesAny(q, ["activity", "recent event", "what happened"])) {
      const events = responsibilities.flatMap(item => (item.events || []).map(event => ({
        ...event, responsibilityId: item.id, responsibilityTitle: item.title
      }))).sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 8);
      return response("recent_activity",
        events.length
          ? "Recent recorded activity: " + events.map(event => String(event.type).replaceAll("_", " ") + " — " + event.responsibilityTitle + " (" + isoDate(event.at) + ")").join("; ") + "."
          : "No activity events have been recorded in this workspace.",
        { evidence: events.map(event => ({ ref: "event:" + event.id, source: "sesha_activity_record", observed_at: event.at || null })) }
      );
    }
    if (!named) {
      const statusMap = [
        ["blocked", ["blocked", "stuck"]],
        ["awaiting_approval", ["awaiting approval", "pending approval"]],
        ["active", ["active", "in progress"]],
        ["completed", ["completed", "finished"]],
        ["failed", ["failed"]]
      ];
      const selectedStatus = statusMap.find(([, terms]) => includesAny(q, terms));
      if (selectedStatus) {
        const matches = responsibilities.filter(item => item.status === selectedStatus[0]);
        return response("responsibility_list",
          matches.length
            ? matches.length + " " + selectedStatus[0].replaceAll("_", " ") + " responsibility(ies): " + matches.slice(0, 10).map(item => item.title + (item.currentState?.blocker ? " — blocker: " + item.currentState.blocker : "")).join("; ") + (matches.length > 10 ? "; and " + (matches.length - 10) + " more." : ".")
            : "There are no " + selectedStatus[0].replaceAll("_", " ") + " responsibilities recorded.",
          { evidence: matches.slice(0, 30).map(item => ({ ref: "responsibility:" + item.id, source: "sesha_workspace_record", observed_at: item.updatedAt || null })) }
        );
      }
    }
    if (named) {
      const operationCounts = countBy(named.operations || [], "state");
      const latestEvent = named.events?.at(-1);
      const answer = "Responsibility: " + named.title + ". Status: " + String(named.status).replaceAll("_", " ") +
        ". Current stage: " + String(named.currentState?.stage || "not recorded").replaceAll("_", " ") +
        ". Recorded operations: " + (named.operations?.length || 0) +
        " (" + (operationCounts.succeeded || 0) + " succeeded, " + (operationCounts.failed || 0) + " failed)." +
        (named.currentState?.blocker ? " Blocker: " + named.currentState.blocker + "." : "") +
        (latestEvent ? " Latest event: " + String(latestEvent.type).replaceAll("_", " ") + " at " + isoDate(latestEvent.at) + "." : "");
      return response("responsibility_detail", answer, {
        evidence: [{ ref: "responsibility:" + named.id, source: "sesha_workspace_record", observed_at: named.updatedAt || null }],
        suggested_next_step: named.status === "blocked" ? "Resolve the recorded blocker using confirmed business information." : null
      });
    }
    return response("workspace_status",
      "This workspace contains " + counts.total + " recorded responsibilities: " + counts.active + " active, " +
      counts.blocked + " blocked, " + counts.awaiting_approval + " awaiting approval, " +
      counts.completed + " completed, " + counts.failed + " failed and " + counts.cancelled + " cancelled.",
      { evidence: responsibilities.slice(0, 30).map(item => ({ ref: "responsibility:" + item.id, source: "sesha_workspace_record", observed_at: item.updatedAt || null })),
        suggested_next_step: counts.blocked ? "Review blocked responsibilities and resolve their recorded blockers." : null }
    );
  }

  if (includesAny(q, ["who are you", "what are you", "are you an ai", "are you vishn", "are you sesha"])) {
    return response("identity",
      "I am Vishn AI. Sesha is the business-operations system that applies my intelligence to structured work, maintains operational state, coordinates specialist workflows and verifies outputs. This runtime uses a model-free, deterministic reasoning core; it is not yet a trained general-purpose language model."
    );
  }

  return response("outside_current_capability",
    "I have received your request, but I cannot yet reason reliably about that subject with the capabilities installed in this runtime. I will not invent an answer or pretend an external model handled it. I can currently inspect this workspace's responsibilities and receivables assessments, and execute the registered proposal workflow. The general-intelligence language and knowledge system is still under development.",
    { confidence: "limited", limitations: ["No unrestricted general-language model is present.", "No external AI model was used as a fallback."],
      suggested_next_step: "Provide the relevant business records or describe a supported operational task." }
  );
}
