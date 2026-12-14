"use client";
import {useState} from "react";
export function FactoryAccessControls({organizationId,plan,status}:{organizationId:string;plan:string;status:string}){
 const[busy,setBusy]=useState(false);const[current,setCurrent]=useState(status);const[message,setMessage]=useState("");
 async function change(action:"suspend"|"reactivate"){setBusy(true);setMessage("");try{const response=await fetch("/api/factory/access",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({organizationId,action})});const result=await response.json();if(!response.ok)throw new Error(result.error??"Access update failed.");setCurrent(result.access_status);setMessage(action==="suspend"?"Workspace suspended.":"Workspace reactivated.");}catch(error){setMessage(error instanceof Error?error.message:"Access update failed.");}finally{setBusy(false);}}
 return <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}><span className="eyebrow">{plan} · {current}</span>{current==="active"?<button className="button" disabled={busy} onClick={()=>change("suspend")}>Suspend access</button>:plan==="manual"?<button className="button primary" disabled={busy} onClick={()=>change("reactivate")}>Reactivate access</button>:null}{message&&<span className="muted" style={{fontSize:10}}>{message}</span>}</div>;
}
