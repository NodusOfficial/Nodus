"use client";
import {useState} from "react";
import {track} from "@/lib/analytics";
export function ActivationForm(){
 const[code,setCode]=useState("");const[busy,setBusy]=useState(false);const[message,setMessage]=useState("");
 async function submit(event:React.FormEvent){event.preventDefault();setBusy(true);setMessage("");try{const response=await fetch("/api/access/activate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({code})});const result=await response.json();if(!response.ok)throw new Error(result.error??"Activation failed.");track("workspace_access_activated");setMessage("Access activated. Reloading the workspace…");window.location.assign("/");}catch(error){setMessage(error instanceof Error?error.message:"Activation failed.");}finally{setBusy(false);}}
 return <form onSubmit={submit} style={{display:"grid",gap:10,maxWidth:420,marginTop:14}}><label className="eyebrow" htmlFor="activation-code">ACTIVATION CODE</label><input id="activation-code" className="field" type="password" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} minLength={8} maxLength={128} required placeholder="Enter the code supplied by NODUS"/>{message&&<p role="status" className="muted" style={{fontSize:12}}>{message}</p>}<button className="button primary" disabled={busy||code.length<8}>{busy?"Verifying…":"Activate NODUS"}</button></form>;
}
