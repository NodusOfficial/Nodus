const makeId=()=>crypto.randomUUID();
export async function persistRecommendations(db,workspaceId,findings,now=new Date().toISOString()){
 const result=await db.prepare("SELECT id,fingerprint FROM nodus_recommendations WHERE workspace_id=? AND status='open'").bind(workspaceId).all();
 const existing=result.results||[],current=new Set(findings.map(x=>x.fingerprint));
 const statements=findings.map(f=>db.prepare("INSERT INTO nodus_recommendations(id,workspace_id,fingerprint,category,source_type,source_id,title,rationale,next_action,priority_score,verification_status,evidence_json,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,'verified',?,'open',?,?) ON CONFLICT(workspace_id,fingerprint) DO UPDATE SET title=excluded.title,rationale=excluded.rationale,next_action=excluded.next_action,priority_score=excluded.priority_score,verification_status='verified',evidence_json=excluded.evidence_json,updated_at=excluded.updated_at").bind(makeId(),workspaceId,f.fingerprint,f.category,f.source_type,f.source_id,f.title,f.rationale,f.next_action,f.priority_score,JSON.stringify(f.evidence),now,now));
 const stale=existing.filter(x=>!current.has(x.fingerprint));
 for(const item of stale)statements.push(db.prepare("UPDATE nodus_recommendations SET status='dismissed',verification_status='rejected',rationale='The current workspace records no longer support this finding.',updated_at=? WHERE id=? AND workspace_id=? AND status='open'").bind(now,item.id,workspaceId));
 if(statements.length)await db.batch(statements);
 return{refreshed:findings.length,staleClosed:stale.length};
}
