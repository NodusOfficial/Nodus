"use client";
import {useState} from "react";
const choices=[{label:"Accepted",status:"accepted"},{label:"Ignored",status:"ignored"},{label:"Wrong",status:"rejected"},{label:"Completed",status:"completed"}] as const;
export function RecommendationFeedback({id}:{id:string}){
 const[busy,setBusy]=useState(false);const[chosen,setChosen]=useState("");const[error,setError]=useState("");
 async function record(status:string){setBusy(true);setError("");try{const response=await fetch("/api/recommendations/"+encodeURIComponent(id)+"/feedback",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({status})});const result=await response.json();if(!response.ok)throw new Error(result.error??"Outcome could not be recorded.");setChosen(status);}catch(e){setError(e instanceof Error?e.message:"Outcome could not be recorded.");}finally{setBusy(false);}}
 if(chosen)return <div className="recommendation-feedback-done" role="status">Outcome recorded · {chosen==="rejected"?"Wrong":chosen[0]!.toUpperCase()+chosen.slice(1)}. Future ranking can learn from this signal.</div>;
 return <div className="recommendation-feedback"><span>WHAT HAPPENED?</span><div>{choices.map(choice=><button type="button" key={choice.status} disabled={busy} onClick={()=>record(choice.status)}>{busy?"Saving…":choice.label}</button>)}</div>{error&&<p role="alert">{error}</p>}</div>;
}
