import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
import {ActivationForm} from "./activation-form";
import {ManualPaymentForm} from "./manual-payment-form";
export const dynamic="force-dynamic";
function paypalLink(plan:"starter"|"growth"){
 const configured=process.env.PAYPAL_ME_URL?.trim();if(!configured)return null;
 try{const url=new URL(configured);if(url.protocol!=="https:"||!["paypal.me","www.paypal.me"].includes(url.hostname))return null;url.pathname=url.pathname.replace(/\/+$/,"")+"/"+(plan==="starter"?"99USD":"299USD");return url.toString();}catch{return null;}
}
export default async function AccessPage({searchParams}:{searchParams:Promise<{plan?:string}>}){
 const params=await searchParams;
 const db=await createClient();const{data:{user}}=await db.auth.getUser();if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:member}=await db.from("organization_members").select("organization_id,role,organizations(name,plan,access_tier,access_status,access_expires_at)").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return <main className="shell"><WorkspaceNav active="access"/>Create a workspace first.</main>;
 const org=(member as any).organizations;const defaultPlan=params.plan==="growth"?"growth":params.plan==="starter"?"starter":org?.access_tier==="growth"?"growth":"starter";const{data:activation}=await db.from("manual_access_activations").select("code_version,activated_at").eq("organization_id",member.organization_id).maybeSingle();
 const{data:payment}=await db.from("manual_payment_requests").select("id,requested_plan,status,created_at").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(1).maybeSingle();
 const active=org?.plan==="manual"&&org?.access_status==="active"&&(!org?.access_expires_at||Date.parse(org.access_expires_at)>Date.now());
 const paypalLinks={starter:paypalLink("starter"),growth:paypalLink("growth")};
 return <main className="shell"><WorkspaceNav active="access"/>
  <div className="eyebrow" style={{marginTop:24}}>WORKSPACE ACCESS</div><h1 style={{fontSize:38,margin:"8px 0"}}>Access follows verified payment.</h1>
  <p className="muted" style={{lineHeight:1.7,maxWidth:760}}>NODUS uses direct PayPal.me payment and manual approval. Your workspace remains available for evaluation while a paid request is reviewed. No card details or payment credentials are collected here.</p>
  <section className="panel" style={{padding:22,marginTop:20}}>
   <div className="eyebrow">CURRENT WORKSPACE</div><h2 style={{fontSize:24,margin:"8px 0"}}>{org?.name}</h2><div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}><span className="eyebrow">ACCESS · {org?.access_status??"unknown"}</span><span className="eyebrow">TIER · {org?.access_tier??"free"}</span></div>
   {active?<div style={{marginTop:18,borderTop:"1px solid var(--line)",paddingTop:16}}><strong>Paid access is active.</strong><p className="muted" style={{fontSize:12}}>Tier: {(org?.access_tier??"starter").toUpperCase()} · Activated {activation?.activated_at?new Date(activation.activated_at).toLocaleString():"on record"}.</p><p className="muted" style={{fontSize:12}}>Paid access runs until {org?.access_expires_at?new Date(org.access_expires_at).toLocaleString():"expiry not recorded"}. Monthly renewal is manual through PayPal.me.</p><p className="muted" style={{fontSize:12}}>Scheduled intelligence is enabled for this workspace.</p>{["owner","admin"].includes(member.role)&&<ManualPaymentForm paypalLinks={paypalLinks} pendingRequest={payment?.status==="pending"?payment:null} defaultPlan={defaultPlan}/>}</div>:<div style={{marginTop:18,borderTop:"1px solid var(--line)",paddingTop:16}}>
    {["owner","admin"].includes(member.role)?<ManualPaymentForm paypalLinks={paypalLinks} pendingRequest={payment?.status==="pending"?payment:null} defaultPlan={defaultPlan}/>:<p className="muted" style={{fontSize:12}}>Only the workspace owner or an admin can submit payment confirmation.</p>}
    <div style={{marginTop:22,paddingTop:18,borderTop:"1px solid var(--line)"}}><div className="eyebrow">OPERATOR ACTIVATION</div><p className="muted" style={{fontSize:12,lineHeight:1.7}}>If NODUS has already confirmed your payment and issued an activation code, enter it below. Codes are checked server-side and are never stored in browser storage.</p>{["owner","admin"].includes(member.role)?<ActivationForm/>:<p className="muted" style={{fontSize:12}}>Ask your workspace owner to activate access.</p>}</div>
   </div>}
  </section>
 </main>;
}
