import {createClient} from "@/lib/supabase/server";
import {WorkspaceNav} from "@/components/workspace-nav";

export const dynamic="force-dynamic";
export default async function BillingReturn({searchParams}:{searchParams:Promise<{subscription_id?:string}>}){
 const params=await searchParams;const id=params.subscription_id;
 const db=await createClient();const{data:{user}}=await db.auth.getUser();
 if(!user)return <main className="shell"><a href="/login">Sign in to check subscription status.</a></main>;
 const{data:member}=await db.from("organization_members").select("organization_id").eq("user_id",user.id).limit(1).maybeSingle();
 if(!member)return <main className="shell">No workspace membership found.</main>;
 const{data:sub}=id?await db.from("billing_subscriptions").select("plan,status,amount,currency,updated_at").eq("organization_id",member.organization_id).eq("provider_subscription_id",id).maybeSingle():{data:null};
 const active=sub?.status==="active";const pending=sub?.status==="approval_pending";
 return <main className="shell" style={{maxWidth:760}}><WorkspaceNav active="billing"/>
  <section className="panel" style={{padding:28,marginTop:36}}>
   <div className="eyebrow">SUBSCRIPTION / PROVIDER RETURN</div>
   <h1 style={{fontSize:32,margin:"10px 0"}}>{active?"Your NODUS plan is active.":pending?"Approval received. Confirming access.":"Subscription status not confirmed."}</h1>
   {active?<p className="muted" style={{lineHeight:1.7}}>Your {sub?.plan} workspace subscription is active. The verified provider event has updated your workspace entitlement.</p>:pending?<p className="muted" style={{lineHeight:1.7}}>The payment provider returned you to NODUS, but the signed activation event has not yet been processed. Access stays unchanged until the server confirms it. Refresh this page shortly.</p>:<p className="muted" style={{lineHeight:1.7}}>No matching active subscription was found. The payment may have been cancelled, delayed or associated with another workspace. Check Billing before attempting another checkout.</p>}
   {sub&&<p className="muted" style={{fontSize:11}}>Provider status: {sub.status} · {sub.currency} {sub.amount}/month · Updated {new Date(sub.updated_at).toLocaleString()}</p>}
   <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:18}}><a className="button primary" href="/billing">Open billing</a><a className="button" href="/">Open workspace</a></div>
  </section>
 </main>;
}
