"use client";
import {useState} from "react";
type Props={paypalLinks:{starter:string|null;growth:string|null};pendingRequest:{requested_plan:string;status:string;created_at:string}|null;defaultPlan?:"starter"|"growth"};
export function ManualPaymentForm({paypalLinks,pendingRequest,defaultPlan="starter"}:Props){
 const[plan,setPlan]=useState<"starter"|"growth">(defaultPlan);const[payerEmail,setPayerEmail]=useState("");const[transactionReference,setTransactionReference]=useState("");const[note,setNote]=useState("");const[busy,setBusy]=useState(false);const[message,setMessage]=useState("");const[submitted,setSubmitted]=useState(!!pendingRequest);
 const link=paypalLinks[plan];const amount=plan==="starter"?"$99":"$299";
 async function submit(event:React.FormEvent){event.preventDefault();setBusy(true);setMessage("");try{const response=await fetch("/api/payments/request",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({plan,payerEmail,transactionReference,note})});const result=await response.json();if(!response.ok)throw new Error(result.error??"Payment confirmation could not be submitted.");setSubmitted(true);setMessage("Payment confirmation submitted. NODUS will review the transaction and activate the selected tier after verification.");}catch(error){setMessage(error instanceof Error?error.message:"Payment confirmation could not be submitted.");}finally{setBusy(false);}}
 if(submitted)return <div className="payment-request-state" role="status"><strong>Payment confirmation is awaiting review.</strong><p className="muted">Requested tier: {pendingRequest?.requested_plan?.toUpperCase()??plan.toUpperCase()}. Access remains unchanged until an authorized operator verifies the PayPal transaction.</p>{message&&<p>{message}</p>}</div>;
 return <div className="payment-request">
  <div className="eyebrow">MANUAL PAYMENT · PAYPAL.ME</div><h3>Activate or renew paid access.</h3><p className="muted">Choose a tier, complete the one-month payment through PayPal.me, then submit the transaction reference from your receipt. Access is activated or extended by one month after manual verification. PayPal.me does not auto-renew; each renewal is a separate payment.</p>
  <div className="payment-tier-options"><button type="button" className={plan==="starter"?"selected":""} onClick={()=>setPlan("starter")}><span>STARTER</span><strong>$99 <small>/ month</small></strong></button><button type="button" className={plan==="growth"?"selected":""} onClick={()=>setPlan("growth")}><span>GROWTH</span><strong>$299 <small>/ month</small></strong></button></div>
  {link?<a className="button primary paypal-link" href={link} target="_blank" rel="noopener noreferrer">Pay {amount} with PayPal.me ↗</a>:<p className="error-text">The NODUS PayPal.me payment link has not been configured. Contact the NODUS operator.</p>}
  <form onSubmit={submit} className="payment-confirm-form">
   <label className="eyebrow">PAYPAL PAYER EMAIL<input className="field" type="email" autoComplete="email" value={payerEmail} onChange={e=>setPayerEmail(e.target.value)} placeholder="Email shown on the PayPal receipt" required/></label>
   <label className="eyebrow">TRANSACTION REFERENCE<input className="field" value={transactionReference} onChange={e=>setTransactionReference(e.target.value)} minLength={5} maxLength={160} placeholder="PayPal transaction ID" required/></label>
   <label className="eyebrow">NOTE <span>OPTIONAL</span><textarea className="field" rows={2} value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} placeholder="Any context for the payment reviewer"/></label>
   <button className="button primary" disabled={busy||!link}>{busy?"Submitting…":"Submit payment confirmation"}</button>
  </form>
  {message&&<p role="alert" className="muted" style={{fontSize:12}}>{message}</p>}
  <p className="payment-disclaimer">NODUS does not collect card details. Do not submit passwords, full card numbers or security codes. Payment is made directly through PayPal. Paid access is not active until the operator confirms receipt.</p>
 </div>;
}
