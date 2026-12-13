import { buildVerifiedRecommendations } from "../engine/intelligence.js";

const MAX_ORGANIZATIONS_PER_RUN = 50;
const makeId = () => crypto.randomUUID();

async function rows(db, table, organizationId) {
  const result = await db.prepare("SELECT * FROM " + table + " WHERE organization_id = ?").bind(organizationId).all();
  return result.results || [];
}

export async function analyseWorkspace(db, organizationId, now = new Date().toISOString()) {
  const [clients, projects, tasks, opportunities] = await Promise.all([
    rows(db, "nodus_clients", organizationId),
    rows(db, "nodus_projects", organizationId),
    rows(db, "nodus_tasks", organizationId),
    rows(db, "nodus_opportunities", organizationId)
  ]);
  const records = { clients, projects, tasks, opportunities };
  const findings = buildVerifiedRecommendations(records, now);
  const statements = findings.map((finding) => db.prepare(`
    INSERT INTO nodus_recommendations
      (id, organization_id, fingerprint, category, source_type, source_id, title, rationale,
       next_action, priority_score, verification_status, evidence_json, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified', ?, 'open', ?, ?)
    ON CONFLICT(organization_id, fingerprint) DO UPDATE SET
      title = excluded.title,
      rationale = excluded.rationale,
      next_action = excluded.next_action,
      priority_score = excluded.priority_score,
      verification_status = 'verified',
      evidence_json = excluded.evidence_json,
      updated_at = excluded.updated_at
  `).bind(
    makeId(), organizationId, finding.fingerprint, finding.category, finding.source_type,
    finding.source_id, finding.title, finding.rationale, finding.next_action,
    finding.priority_score, JSON.stringify(finding.evidence), now, now
  ));
  if (statements.length) await db.batch(statements);
  const recordsAnalysed = clients.length + projects.length + tasks.length + opportunities.length;
  await db.prepare(`
    INSERT INTO nodus_analysis_runs
      (id, organization_id, status, records_analysed, findings_refreshed, error_message, started_at, completed_at)
    VALUES (?, ?, 'completed', ?, ?, '', ?, ?)
  `).bind(makeId(), organizationId, recordsAnalysed, findings.length, now, new Date().toISOString()).run();
  return { recordsAnalysed, findingsRefreshed: findings.length };
}

async function processOrganizations(env) {
  if (!env.LEADS_DB) throw new Error("LEADS_DB binding is missing.");
  const db = env.LEADS_DB;
  const result = await db.prepare(`
    SELECT o.id
    FROM nodus_organizations o
    LEFT JOIN (
      SELECT organization_id, MAX(completed_at) AS last_attempt
      FROM nodus_analysis_runs
      GROUP BY organization_id
    ) r ON r.organization_id = o.id
    ORDER BY COALESCE(r.last_attempt, '') ASC, o.created_at ASC
    LIMIT ?
  `).bind(MAX_ORGANIZATIONS_PER_RUN).all();

  for (const organization of result.results || []) {
    const started = new Date().toISOString();
    try {
      await analyseWorkspace(db, organization.id, started);
    } catch (error) {
      await db.prepare(`
        INSERT INTO nodus_analysis_runs
          (id, organization_id, status, records_analysed, findings_refreshed, error_message, started_at, completed_at)
        VALUES (?, ?, 'failed', 0, 0, ?, ?, ?)
      `).bind(makeId(), organization.id, String(error?.message || "Analysis failed").slice(0, 500), started, new Date().toISOString()).run();
    }
  }
}

export default {
  async scheduled(_event, env, context) {
    context.waitUntil(processOrganizations(env));
  },
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/health" && request.method === "GET") {
      return Response.json({ ok: true, service: "nodus-analysis-agent", database: !!env.LEADS_DB });
    }
    return new Response("Not found", { status: 404 });
  }
};
