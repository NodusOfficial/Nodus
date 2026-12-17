import { assessControlAction, normalizeControlPolicy, validateControlPolicy } from "../../engine/aurelis-control.js";
const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer" } });
async function readBody(request, limit = 7000) {
  const raw = await request.text();
  if (raw.length > limit) throw new Error("Request too large.");
  try { const value = JSON.parse(raw); if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("JSON object required."); return value; }
  catch (error) { throw new Error(error.message === "JSON object required." ? error.message : "Invalid JSON."); }
}
async function getPolicy(db, workspaceId) {
  const row = await db.prepare("SELECT pause_all,allowed_l2_json,blocked_json,max_l2_per_day,updated_at FROM aurelis_control_policies WHERE workspace_id=?").bind(workspaceId).first();
  return normalizeControlPolicy(row);
}
async function writeEvent(db, workspaceId, actorId, eventType, entityType, entityId, details) {
  await db.prepare("INSERT INTO aurelis_control_events (id,workspace_id,actor_account_id,event_type,entity_type,entity_id,details_json,created_at) VALUES (?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), workspaceId, actorId, eventType, entityType, entityId, JSON.stringify(details), new Date().toISOString()).run();
}
export async function handleAurelisControl({ request, db, customerSession }) {
  if (!db) return json({ error: "NODUS database is unavailable." }, 503);
  const actor = await customerSession(request, db);
  if (!actor || !actor.workspace_id) return json({ error: "Authenticated customer workspace required." }, 401);
  const workspaceId = actor.workspace_id, path = new URL(request.url).pathname, method = request.method;
  try {
    if (path === "/api/aurelis/control" && method === "GET") {
      const [policy, proposals, events] = await Promise.all([
        getPolicy(db, workspaceId),
        db.prepare("SELECT id,action_type,title,rationale,policy_decision,policy_reason,status,evidence_refs_json,created_at FROM aurelis_action_proposals WHERE workspace_id=? ORDER BY created_at DESC LIMIT 50").bind(workspaceId).all(),
        db.prepare("SELECT id,event_type,entity_type,entity_id,details_json,created_at FROM aurelis_control_events WHERE workspace_id=? ORDER BY created_at DESC LIMIT 50").bind(workspaceId).all()
      ]);
      return json({ product:"NODUS", control_plane:"Aurelis", policy, proposals:proposals.results||[], audit_events:events.results||[], execution:"disabled_in_this_release", evidence:"References are retained; source authenticity and business outcomes are not independently verified by this endpoint." });
    }
    if (path === "/api/aurelis/control/policy" && method === "PATCH") {
      let body; try { body = await readBody(request,4000); } catch(error) { return json({error:error.message},400); }
      const currentRow = await db.prepare("SELECT pause_all,allowed_l2_json,blocked_json,max_l2_per_day,updated_at FROM aurelis_control_policies WHERE workspace_id=?").bind(workspaceId).first();
      const checked = validateControlPolicy(body,currentRow);
      if (!checked.ok) return json({error:checked.error},400);
      const now = new Date().toISOString();
      await db.prepare("INSERT INTO aurelis_control_policies (workspace_id,pause_all,allowed_l2_json,blocked_json,max_l2_per_day,updated_by,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(workspace_id) DO UPDATE SET pause_all=excluded.pause_all,allowed_l2_json=excluded.allowed_l2_json,blocked_json=excluded.blocked_json,max_l2_per_day=excluded.max_l2_per_day,updated_by=excluded.updated_by,updated_at=excluded.updated_at")
        .bind(workspaceId,checked.policy.pause_all,checked.policy.allowed_l2_json,checked.policy.blocked_json,checked.policy.max_l2_per_day,actor.account_id,now).run();
      await writeEvent(db,workspaceId,actor.account_id,"policy_updated","control_policy",workspaceId,{pause_all:checked.policy.pause_all,allowed_l2:JSON.parse(checked.policy.allowed_l2_json),blocked:JSON.parse(checked.policy.blocked_json),max_l2_per_day:checked.policy.max_l2_per_day});
      return json({ok:true,policy:{...checked.policy,updated_at:now},execution:"Policy changes govern future assessments only; no action was executed."});
    }
    if (path === "/api/aurelis/control/evaluate" && method === "POST") {
      let body; try { body = await readBody(request); } catch(error) { return json({error:error.message},400); }
      const action = body.action && typeof body.action === "object" && !Array.isArray(body.action) ? body.action : {};
      const type = typeof action.type === "string" ? action.type.trim() : "";
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const rationale = typeof body.rationale === "string" ? body.rationale.trim() : "";
      const idempotencyKey = typeof body.idempotency_key === "string" ? body.idempotency_key.trim() : "";
      const evidenceRefs = body.evidence_refs === undefined ? [] : body.evidence_refs;
      const payload = action.payload === undefined ? {} : action.payload;
      if (!type || type.length>100 || !title || title.length>180 || rationale.length>1000 || !/^[A-Za-z0-9:_-]{8,120}$/.test(idempotencyKey) ||
          !Array.isArray(evidenceRefs) || evidenceRefs.length>20 || evidenceRefs.some(ref=>typeof ref!=="string"||!ref.trim()||ref.length>160) ||
          !payload || typeof payload!=="object" || Array.isArray(payload) || JSON.stringify(payload).length>3000) {
        return json({error:"Provide a valid action, title, rationale, idempotency key, evidence references and bounded object payload."},400);
      }
      const policy = await getPolicy(db,workspaceId), assessment = assessControlAction({type},policy), id = crypto.randomUUID(), now = new Date().toISOString();
      const insert = await db.prepare("INSERT OR IGNORE INTO aurelis_action_proposals (id,workspace_id,action_type,title,rationale,action_payload_json,evidence_refs_json,policy_decision,policy_reason,status,idempotency_key,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(id,workspaceId,type,title,rationale,JSON.stringify(payload),JSON.stringify(evidenceRefs),assessment.decision,assessment.reason,assessment.state,idempotencyKey,actor.account_id,now).run();
      const proposal = await db.prepare("SELECT id,action_type,title,rationale,policy_decision,policy_reason,status,evidence_refs_json,created_at FROM aurelis_action_proposals WHERE workspace_id=? AND idempotency_key=?").bind(workspaceId,idempotencyKey).first();
      if (!proposal) return json({error:"The action assessment could not be persisted."},503);
      const inserted = Number(insert.meta?.changes||0)>0;
      if (inserted) await writeEvent(db,workspaceId,actor.account_id,"action_assessed","action_proposal",proposal.id,{action_type:type,decision:assessment.decision,tier:assessment.tier,state:assessment.state,evidence_reference_count:evidenceRefs.length});
      return json({ok:true,proposal,assessment,idempotent_replay:!inserted,evidence_status:"references_recorded_not_independently_verified",execution_status:"not_executed"},inserted?201:200);
    }
    return json({error:"Aurelis control route not found."},404);
  } catch(error) {
    const message = String(error?.message||error);
    if (/no such table|does not exist/i.test(message)) return json({error:"Aurelis control-plane migration 0023 has not been applied to this database."},503);
    console.error("NODUS Aurelis control request failed",message.slice(0,180));
    return json({error:"Aurelis control request failed. No external action was attempted."},503);
  }
}
