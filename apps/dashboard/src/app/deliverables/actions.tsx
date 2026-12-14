"use client";
import {useState} from "react";
import {track} from "@/lib/analytics";

export function DeliverableActions({id,status}:{id:string;status:string}){
  const [message,setMessage]=useState("");const [feedbackType,setFeedbackType]=useState("correction");
  const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
  async function act(body:Record<string,unknown>){
    setBusy(true);setNotice("");
    try{const response=await fetch(`/api/recommendations/${id}/feedback`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw new Error(result.error??"Feedback could not be submitted.");setNotice(result.message??"Recorded. Refresh to see the updated state.");}
    catch(e){setNotice(e instanceof Error?e.message:"Action failed.");}
    finally{setBusy(false);}
  }
  if(status!=="published")return <p className="muted">Current status: {status}</p>;
  return <div style={{display:"grid",gap:10,marginTop:14}}>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <button className="button" disabled={busy} onClick={()=>act({status:"accepted",message:message.trim()})}>Accept</button>
      <button className="button" disabled={busy} onClick={()=>act({status:"ignored",message:message.trim()})}>Ignore</button>
      <button className="button" disabled={busy} onClick={()=>act({status:"rejected",message:message.trim()})}>Reject</button>
      <button className="button primary" disabled={busy} onClick={()=>act({status:"completed",message:message.trim()})}>Complete</button>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"minmax(150px,.35fr) minmax(220px,1fr)",gap:8}}>
      <select className="field" value={feedbackType} onChange={e=>setFeedbackType(e.target.value)}>
        <option value="correction">Factual correction</option><option value="not_useful">Quality issue</option><option value="priority_change">Priority / preference</option><option value="useful">Useful outcome</option>
      </select>
      <textarea className="field" value={message} onChange={e=>setMessage(e.target.value)} rows={2} maxLength={2000} placeholder="Correct a fact, explain what is missing, or tell Central Intelligence what happened."/>
    </div>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
      <span className="muted" style={{fontSize:11}}>Feedback becomes context for future Central Intelligence work.</span>
      <button className="button primary" disabled={busy||message.trim().length<4} onClick={()=>act({feedback_type:feedbackType,message:message.trim()})}>{busy?"Saving…":"Send feedback to Central Intelligence"}</button>
    </div>
    {notice&&<p className="muted" style={{fontSize:12}}>{notice}</p>}
  </div>;
}
