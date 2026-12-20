const keyOf = item => String(item?.id || "");
const signatureOf = item => JSON.stringify({
  category: item?.category ?? null,
  priority_score: item?.priority_score ?? null,
  severity: item?.severity ?? null,
  finding_summary: item?.finding_summary ?? null,
  proposed_resolution: item?.proposed_resolution ?? null,
  inputs: item?.inputs ?? []
});

/**
 * Compare two independently generated operational snapshots.
 * Disappearance means "no longer detected", never proof of resolution.
 */
export function compareMonitorRuns(previous = [], current = []) {
  if (!Array.isArray(previous) || !Array.isArray(current)) {
    throw new Error("Monitor snapshots must be arrays");
  }
  const before = new Map(previous.map(item => [keyOf(item), item]).filter(([key]) => key));
  const after = new Map(current.map(item => [keyOf(item), item]).filter(([key]) => key));
  const events = [];
  for (const [id, item] of after) {
    const old = before.get(id);
    if (!old) {
      events.push({ type: "new_operation", operation_id: id, title: item.finding_title, severity: item.severity });
    } else if (signatureOf(old) !== signatureOf(item)) {
      events.push({ type: "operation_changed", operation_id: id, title: item.finding_title, severity: item.severity });
    }
  }
  for (const [id, item] of before) {
    if (!after.has(id)) {
      events.push({
        type: "no_longer_detected",
        operation_id: id,
        title: item.finding_title,
        severity: item.severity,
        note: "The exception is absent from the latest snapshot. Resolution has not been independently verified."
      });
    }
  }
  const rank = { new_operation: 0, operation_changed: 1, no_longer_detected: 2 };
  events.sort((a, b) => rank[a.type] - rank[b.type] || a.operation_id.localeCompare(b.operation_id));
  return events;
}

export function createMonitorBriefing(report, events = [], scannedAt = new Date().toISOString()) {
  if (!report || !Array.isArray(report.operations)) throw new Error("A valid operational report is required");
  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const operation of report.operations) {
    if (Object.hasOwn(bySeverity, operation.severity)) bySeverity[operation.severity]++;
  }
  return {
    generated_at: scannedAt,
    workspace_id: report.workspace_id,
    source_counts: report.business_state.source_counts,
    active_operation_count: report.operations.length,
    by_severity: bySeverity,
    new_operations: events.filter(item => item.type === "new_operation").length,
    changed_operations: events.filter(item => item.type === "operation_changed").length,
    no_longer_detected: events.filter(item => item.type === "no_longer_detected").length,
    business_outcomes_verified: 0,
    execution_boundary: report.execution_boundary
  };
}
