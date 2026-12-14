import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
const when=(value:string|null)=>value?new Date(value).toLocaleString():"Not recorded";
export default async function MemoryPage(){
 const db=await createClient();const{data:{user}}=await db.auth.getUser();if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:membership}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();if(!membership)return <main className="shell"><WorkspaceNav active="memory"/>Create a workspace first.</main>;
 const org=membership.organization_id;
 const [settings,clients,projects,tasks,opportunities,events,snapshot]=await Promise.all([
  db.from("organization_settings").select("services,current_challenges").eq("organization_id",org).maybeSingle(),
  db.from("clients").select("id,name,company,status,last_interaction_at,notes,created_at,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(250),
  db.from("projects").select("id,client_id,name,status,due_at,last_progress_at,created_at,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(500),
  db.from("tasks").select("id,client_id,project_id,title,status,priority,due_at,completed_at,created_at,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(1000),
  db.from("opportunities").select("id,client_id,project_id,title,stage,opportunity_type,estimated_value,currency,next_follow_up_at,last_activity_at,created_at,updated_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(500),
  db.from("events").select("id,entity_type,entity_id,event_type,payload,created_at").eq("organization_id",org).order("created_at",{ascending:false}).limit(60),
  db.from("business_memory_snapshots").select("snapshot_hash,source_counts,created_at").eq("organization_id",org).order("created_at",{ascending:false}).limit(1).maybeSingle()
 ]);
 const cs=clients.data??[],ps=projects.data??[],ts=tasks.data??[],os=opportunities.data??[],es=events.data??[];
 const counts={clients:cs.length,projects:ps.length,tasks:ts.length,opportunities:os.length,events:es.length};
 return <main className="shell"><WorkspaceNav active="memory"/>
  <div className="eyebrow" style={{marginTop:24}}>PERSISTENT BUSINESS MEMORY</div><h1 style={{fontSize:38,margin:"8px 0"}}>What NODUS knows.</h1>
  <p className="muted" style={{maxWidth:760,lineHeight:1.7}}>A connected, inspectable representation of the business. Every relationship below comes from a stored record or captured activity—not an inferred customer fact.</p>
  <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10,marginTop:22}}>{Object.entries(counts).map(([name,count])=><div className="panel" key={name} style={{padding:16}}><div className="eyebrow">{name}</div><strong style={{fontSize:28}}>{count}</strong><div className="muted" style={{fontSize:10}}>Linked source records</div></div>)}</section>
  <section className="panel" style={{padding:22,marginTop:16}}><div className="eyebrow">BUSINESS CONTEXT</div><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(250px,1fr))",gap:18,marginTop:14}}><div><h2 style={{fontSize:17}}>Services</h2><p className="muted" style={{fontSize:13,lineHeight:1.7}}>{(settings.data?.services??[]).join(" · ")||"No services recorded."}</p></div><div><h2 style={{fontSize:17}}>Current challenges</h2><ul className="muted" style={{fontSize:13,lineHeight:1.8}}>{(settings.data?.current_challenges??[]).length?(settings.data?.current_challenges??[]).map((x:string,i:number)=><li key={i}>{x}</li>):<li>No current challenges recorded.</li>}</ul></div></div><p className="muted" style={{fontSize:10}}>Latest snapshot: {snapshot.data?when(snapshot.data.created_at)+" · "+snapshot.data.snapshot_hash.slice(0,16):"No memory snapshot yet."}</p></section>
  <div className="eyebrow" style={{marginTop:24}}>RELATIONSHIP GRAPH · CLIENT ↔ PROJECT ↔ TASK ↔ OPPORTUNITY</div>
  {cs.length?cs.map((client:any)=>
   <section className="panel" key={client.id} style={{padding:20,marginTop:12}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><h2 style={{fontSize:20,margin:"0 0 5px"}}>{client.company||client.name}</h2><p className="muted" style={{fontSize:11,margin:0}}>{client.name} · {client.status} · Last interaction {when(client.last_interaction_at)}</p></div><span className="eyebrow">CLIENT NODE</span></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginTop:16}}>
     <div><strong className="eyebrow">PROJECTS · {ps.filter((p:any)=>p.client_id===client.id).length}</strong>{ps.filter((p:any)=>p.client_id===client.id).map((p:any)=><div key={p.id} style={{borderTop:"1px solid var(--line)",padding:"9px 0"}}><strong style={{fontSize:12}}>{p.name}</strong><p className="muted" style={{fontSize:10,margin:"3px 0"}}>{p.status} · Progress {when(p.last_progress_at)}</p><div className="muted" style={{fontSize:10}}>Tasks: {ts.filter((t:any)=>t.project_id===p.id).length} · Opportunities: {os.filter((o:any)=>o.project_id===p.id).length}</div></div>)}</div>
     <div><strong className="eyebrow">TASKS · {ts.filter((t:any)=>t.client_id===client.id).length}</strong>{ts.filter((t:any)=>t.client_id===client.id).slice(0,8).map((t:any)=><div key={t.id} style={{borderTop:"1px solid var(--line)",padding:"9px 0"}}><strong style={{fontSize:12}}>{t.title}</strong><p className="muted" style={{fontSize:10,margin:"3px 0"}}>{t.status} · {t.priority} · Due {when(t.due_at)}</p></div>)}</div>
     <div><strong className="eyebrow">OPPORTUNITIES · {os.filter((o:any)=>o.client_id===client.id).length}</strong>{os.filter((o:any)=>o.client_id===client.id).map((o:any)=><div key={o.id} style={{borderTop:"1px solid var(--line)",padding:"9px 0"}}><strong style={{fontSize:12}}>{o.title}</strong><p className="muted" style={{fontSize:10,margin:"3px 0"}}>{o.stage} · Next follow-up {when(o.next_follow_up_at)}</p></div>)}</div>
    </div>
    {client.notes&&<p className="muted" style={{fontSize:11,marginTop:12}}>Context: {client.notes}</p>}
   </section>
  ):<section className="panel" style={{padding:20,marginTop:12}}><p className="muted">No client nodes exist yet. <Link href="/business" style={{color:"var(--gold)"}}>Add business records</Link> to build the graph.</p></section>}
  <section className="panel" style={{padding:22,marginTop:18}}><div className="eyebrow">RECENT BUSINESS HISTORY</div><h2 style={{fontSize:20}}>Recorded activity</h2>{es.length?es.map((event:any)=><div key={event.id} style={{borderTop:"1px solid var(--line)",padding:"12px 0",display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><strong style={{fontSize:12}}>{event.event_type.replaceAll("_"," ")}</strong><p className="muted" style={{fontSize:10,margin:"4px 0"}}>{event.entity_type} · {event.entity_id?.slice(0,8)}</p></div><span className="muted" style={{fontSize:10}}>{when(event.created_at)}</span></div>):<p className="muted" style={{fontSize:12}}>No activity events recorded yet. Changes to clients, projects, tasks and opportunities will appear here.</p>}</section>
  <p className="muted" style={{fontSize:10,marginTop:16}}>Dependencies are derived from client_id and project_id relationships. NODUS keeps source IDs and timestamps in the underlying records and memory snapshots.</p>
 </main>;
}
