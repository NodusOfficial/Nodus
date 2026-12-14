"use client";
import {useState} from "react";
import {track} from "../analytics";
export function ContactForm(){
 const[name,setName]=useState("");const[email,setEmail]=useState("");const[company,setCompany]=useState("");const[message,setMessage]=useState("");const[website,setWebsite]=useState("");const[busy,setBusy]=useState(false);const[result,setResult]=useState<{ok:boolean;text:string}|null>(null);
 async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setBusy(true);setResult(null);try{const response=await fetch("/api/contact",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name,email,company,message,website})});const payload=await response.json();if(!response.ok)throw new Error(payload.error??"Your enquiry could not be sent.");track("contact_enquiry_sent");setResult({ok:true,text:"Your enquiry has been delivered. NODUS will respond using the work email you supplied."});setName("");setEmail("");setCompany("");setMessage("");}catch(error){setResult({ok:false,text:error instanceof Error?error.message:"Your enquiry could not be sent."});}finally{setBusy(false);}}
 return <form onSubmit={submit} style={{display:"grid",gap:13}}>
  <label className="eyebrow" htmlFor="contact-name">NAME</label><input id="contact-name" className="contact-field" value={name} onChange={e=>setName(e.target.value)} maxLength={100} required/>
  <label className="eyebrow" htmlFor="contact-email">WORK EMAIL</label><input id="contact-email" className="contact-field" type="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} required/>
  <label className="eyebrow" htmlFor="contact-company">COMPANY</label><input id="contact-company" className="contact-field" value={company} onChange={e=>setCompany(e.target.value)} maxLength={140} required/>
  <label className="eyebrow" htmlFor="contact-message">WHAT SHOULD WE KNOW?</label><textarea id="contact-message" className="contact-field" rows={5} value={message} onChange={e=>setMessage(e.target.value)} minLength={20} maxLength={3000} placeholder="Tell us about your business and the operational problem you want to solve." required/>
  <div aria-hidden="true" style={{position:"absolute",left:"-10000px",width:1,height:1,overflow:"hidden"}}><label htmlFor="contact-website">Website</label><input id="contact-website" tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></div>
  {result&&<p role={result.ok?"status":"alert"} style={{fontSize:12,color:result.ok?"var(--gold)":"#e89a8d"}}>{result.text}</p>}
  <button className="cta" type="submit" disabled={busy}>{busy?"Sending enquiry…":"Send enquiry"}</button>
  <p className="muted" style={{fontSize:10,lineHeight:1.6}}>Do not include passwords, payment details or confidential client information.</p>
 </form>;
}
