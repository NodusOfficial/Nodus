import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
import {ActivationForm} from "./activation-form";
export const dynamic="force-dynamic";
export default async function AccessPage(){
 const db=await createClient();const{data:{user}}=await db.auth.getUser();if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:member}=await db.from("organization_members").select("organization_id,role,organizations(name,plan,access_status)").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return <main className="shell"><WorkspaceNav active="access"/>Create a workspace first.</main>;
 const org=(member as any).organizations;const{data:activation}=await db.from("manual_access_activations").select("code_version,activated_at").eq("organization_id",member.organization_id).maybeSingle();
 const active=org?.plan==="manual"&&org?.access_status==="active";
 return <main className="shell" style={{maxWidth:850}}><WorkspaceNav active="access"/>
  <div className="eyebrow" style={{marginTop:24}}>WORKSPACE ACCESS</div><h1 style={{fontSize:38,margin:"8px 0"}}>Access and activation.</h1>
  <p className="muted" style={{lineHeight:1.7,maxWidth:680}}>NODUS access is activated manually after commercial approval. No payment credentials or payment-provider account are collected in this workspace.</p>
  <section className="panel" style={{padding:22,marginTop:20}}>
   <div className="eyebrow">CURRENT WORKSPACE</div><h2 style={{fontSize:24,margin:"8px 0"}}>{org?.name}</h2><div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}><span className="eyebrow">PLAN · {org?.plan??"free"}</span><span className="eyebrow">ACCESS · {org?.access_status??"unknown"}</span></div>
   {active?<div style={{marginTop:18,borderTop:"1px solid var(--line)",paddingTop:16}}><strong>Manual access is active.</strong><p className="muted" style={{fontSize:12}}>Activated {activation?.activated_at?new Date(activation.activated_at).toLocaleString():"on record"} · {activation?.code_version??"manual access"}</p><p className="muted" style={{fontSize:12}}>Central Intelligence can run advanced work for this workspace.</p></div>:<div style={{marginTop:18,borderTop:"1px solid var(--line)",paddingTop:16}}><strong>Workspace evaluation is available.</strong><p className="muted" style={{fontSize:12,lineHeight:1.7}}>Enter the activation code supplied by the NODUS operator after access has been approved. The code is checked server-side and is never stored in browser storage.</p>{["owner","admin"].includes(member.role)?<ActivationForm/>:<p className="muted" style={{fontSize:12}}>Ask your workspace owner to activate access.</p>}</div>}
  </section>
  <section className="panel" style={{padding:18,marginTop:16}}><div className="eyebrow">ACCESS CONTROL</div><p className="muted" style={{fontSize:11,lineHeight:1.7,marginBottom:0}}>Activation is organization-scoped and audited. The activation code is stored only as a server-side secret; the database records the workspace, operator version and activation event—not the code itself.</p></section>
 </main>;
}
