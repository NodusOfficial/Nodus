const makeId = () => crypto.randomUUID();

/**
 * Persist only currently verifiable recommendations. Formerly-open findings
 * no longer supported by current records are removed from the active queue.
 */
export async function persistRecommendations(db, organizationId, findings, now = new Date().toISOString()) {
  const existingResult = await db.prepare("SELECT id, fingerprint FROM nodus_recommendations WHERE organization_id = ? AND status = 'open'").bind(organizationId).all();
  const existing = existingResult.results || [];
  const currentFingerprints = new Set(findings.map(item => item.fingerprint));
  const statements = findings.map(finding => db.prepare(
    "INSERT INTO nodus_recommendations (id,organization_id,fingerprint,category,source_type,source_id,title,rationale,next_action,priority_score,verification_status,evidence_json,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,'verified',?,'open',?,?) ON CONFLICT(organization_id,fingerprint) DO UPDATE SET title=excluded.title,rationale=excluded.rationale,next_action=excluded.next_action,priority_score=excluded.priority_score,verification_status='verified',evidence_json=excluded.evidence_json,updated_at=excluded.updated_at"
  ).bind(makeId(), organizationId, finding.fingerprint, finding.category, finding.source_type, finding.source_id, finding.title, finding.rationale, finding.next_action, finding.priority_score, JSON.stringify(finding.evidence), now, now));
  const stale = existing.filter(item => !currentFingerprints.has(item.fingerprint));
  for (const item of stale) {
    statements.push(db.prepare("UPDATE nodus_recommendations SET status='dismissed',verification_status='rejected',rationale='The current workspace records no longer support this finding.',updated_at=? WHERE id=? AND organization_id=? AND status='open'").bind(now, item.id, organizationId));
  }
  if (statements.length) await db.batch(statements);
  return { refreshed: findings.length, staleClosed: stale.length };
}
