"use client";
import {useState} from "react";
export function SubscriptionControls({isAdmin,active,pending,plan,status}:{isAdmin:boolean;active:boolean;pending:boolean;plan:string;status:string}){
 const[busy,setBusy]=useState(false);const[notice,setNotice]=useState("");
 async function checkout(selected:"starter"|"growth"){
  setBusy(true);setNotice("");
  try{const r=await fetch("/api/billing/subscribe",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({plan:selected})});const j=await r.json();if(!r.ok)throw new Error(j.error??"Checkout could not start.");window.location.assign(j.approvalUrl);}
  catch(e){setNotice(e instanceof Error?e.message:"Checkout failed.");setBusy(false);}
 }
 async function cancel(){
  if(!window.confirm("Cancel the current NODUS subscription?"))return;
  setBusy(true);setNotice("");
  try{const r=await fetch("/api/billing/cancel",{method:"POST"});const j=await r.json();if(!r.ok)throw new Error(j.error??"Cancellation failed.");setNotice(j.message??"Cancellation requested.");}
  catch(e){setNotice(e instanceof Error?e.message:"Cancellation failed.");}
  finally{setBusy(false);}
 }
 return <div style={{display:"grid",gap:12}}>
  {active?<div className="panel" style={{padding:16}}><strong>{plan==="growth"?"Growth":"Starter"} subscription is active.</strong><p className="muted" style={{fontSize:12}}>Access is synchronized from verified payment-provider events. {status==="active"?"Your workspace is currently entitled.":""}</p>{isAdmin&&<button className="button" disabled={busy} onClick={cancel}>{busy?"Processing…":"Cancel subscription"}</button>}</div>:pending?<div className="panel" style={{padding:16}}><strong>Checkout awaiting confirmation.</strong><p className="muted" style={{fontSize:12}}>The workspace remains restricted until the payment provider confirms activation. Refresh this page after approval.</p></div>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>
   <article className="panel" style={{padding:18}}><div className="eyebrow">STARTER</div><div style={{fontSize:34,margin:"8px 0"}}>$99<span className="muted" style={{fontSize:13}}>/month</span></div><p className="muted" style={{fontSize:12}}>Business workspace, memory, client/project/task tracking, opportunity and risk detection, recommendations, verification and operations feed.</p><button className="button primary" disabled={!isAdmin||busy} onClick={()=>checkout("starter")}>{busy?"Opening checkout…":"Choose Starter"}</button></article>
   <article className="panel" style={{padding:18,borderColor:"var(--gold)"}}><div className="eyebrow">GROWTH</div><div style={{fontSize:34,margin:"8px 0"}}>$299<span className="muted" style={{fontSize:13}}>/month</span></div><p className="muted" style={{fontSize:12}}>Everything in Starter, with expanded team capacity and advanced intelligence features as they are enabled for the workspace.</p><button className="button primary" disabled={!isAdmin||busy} onClick={()=>checkout("growth")}>{busy?"Opening checkout…":"Choose Growth"}</button></article>
  </div>}
  {!isAdmin&&<p className="muted" style={{fontSize:11}}>Only a workspace owner or admin can change the subscription.</p>}
  {notice&&<p className="muted" role="status" style={{fontSize:12}}>{notice}</p>}
 </div>;
}
