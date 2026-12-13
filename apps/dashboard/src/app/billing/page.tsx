import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";
import {SubscriptionControls} from "./subscription-controls";

export const dynamic="force-dynamic";
export default async function BillingPage(){
 const db=await createClient();const{data:{user}}=await db.auth.getUser();
 if(!user)return <main className="shell"><a href="/login">Sign in</a></main>;
 const{data:member}=await db.from("organization_members").select("organization_id,role,organizations(name,plan,access_status)").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return <main className="shell">Create a workspace first.</main>;
 const org=(member as any).organizations;const admin=["owner","admin"].includes(member.role);
 const dayStart=new Date();dayStart.setUTCHours(0,0,0,0);
 const [subscription,usage]=await Promise.all([
  db.from("billing_subscriptions").select("plan,status,currency,amount,current_period_start,current_period_end,cancel_at_period_end,updated_at").eq("organization_id",member.organization_id).order("created_at",{ascending:false}).limit(1).maybeSingle(),
  db.from("work_requests").select("id",{count:"exact",head:true}).eq("organization_id",member.organization_id).eq("access_mode",org?.plan==="free"?"free":"advanced").gte("created_at",dayStart.toISOString())
 ]);
 const active=subscription.data?.status==="active";const pending=subscription.data?.status==="approval_pending";
 const plan=org?.plan??"free";const dailyCap=plan==="growth"?30:plan==="starter"?10:5;const used=usage.count??0;
 return <main className="shell" style={{maxWidth:920}}>
  <WorkspaceNav active="billing"/>
  <div className="eyebrow" style={{marginTop:24}}>ACCOUNT / PLAN & USAGE</div>
  <h1 style={{fontSize:38,margin:"8px 0"}}>Your NODUS workspace</h1>
  <p className="muted" style={{lineHeight:1.7,maxWidth:720}}>Manage the subscription and see how much of the workspace's included daily intelligence allowance has been used. Payment confirmation comes from verified provider events, never from a client-side success message.</p>
  <section className="panel" style={{padding:22,marginTop:20}}>
   <div className="eyebrow">CURRENT PLAN</div><div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><div><h2 style={{fontSize:26,margin:"8px 0"}}>{plan==="growth"?"Growth":plan==="starter"?"Starter":"Free workspace"}</h2><p className="muted" style={{fontSize:12,margin:0}}>{org?.name} · {org?.access_status??"unknown"} access</p></div><span className="eyebrow">{active?"SUBSCRIPTION ACTIVE":pending?"AWAITING APPROVAL":"NO ACTIVE SUBSCRIPTION"}</span></div>
   <div style={{marginTop:18,borderTop:"1px solid var(--line)",paddingTop:16}}><div style={{display:"flex",justifyContent:"space-between",gap:10}}><strong style={{fontSize:13}}>Today's intelligence requests</strong><span className="muted" style={{fontSize:12}}>{used} / {dailyCap}</span></div><div style={{height:6,background:"var(--panel-2)",borderRadius:99,overflow:"hidden",marginTop:9}}><div style={{height:"100%",width:Math.min(100,used/dailyCap*100)+"%",background:"var(--gold)",borderRadius:99}}/></div><p className="muted" style={{fontSize:11,marginTop:8}}>Daily safety limits: Free 5 · Starter 10 · Growth 30 requests. These are operational caps, not a complete token or compute-credit meter.</p></div>
   {subscription.data&&<p className="muted" style={{fontSize:11,marginTop:12}}>Last subscription update: {new Date(subscription.data.updated_at).toLocaleString()} · {subscription.data.currency} {subscription.data.amount}/month</p>}
  </section>
  <section style={{marginTop:22}}><div className="eyebrow">SUBSCRIPTION MANAGEMENT</div><h2 style={{fontSize:24,margin:"8px 0 14px"}}>Choose your workspace</h2><SubscriptionControls isAdmin={admin} active={active} pending={pending} plan={plan} status={org?.access_status??"free"}/></section>
  <section className="panel" style={{padding:18,marginTop:20}}><div className="eyebrow">PAYMENT SECURITY</div><p className="muted" style={{fontSize:12,lineHeight:1.7,marginBottom:0}}>NODUS stores the subscription reference and entitlement state. Payment credentials remain server-side. Subscription activation, suspension and cancellation are accepted only after the payment provider's webhook signature is verified. If checkout is not configured for the merchant account, the plan cannot be purchased from this page.</p></section>
 </main>;
}
