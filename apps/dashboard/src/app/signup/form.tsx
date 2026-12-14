"use client";
import {useState} from "react";
import {createBrowserClient} from "@supabase/ssr";
import {track} from "@/lib/analytics";
export function SignupForm(){
 const[email,setEmail]=useState("");const[name,setName]=useState("");const[message,setMessage]=useState("");const[busy,setBusy]=useState(false);const[sent,setSent]=useState(false);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage("");setSent(false);
  try{const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Supabase is not configured.");const db=createBrowserClient(url,key);
   const{error}=await db.auth.signInWithOtp({email:email.trim().toLowerCase(),options:{shouldCreateUser:true,data:{full_name:name.trim()},emailRedirectTo:window.location.origin+"/auth/confirm"}});
   if(error)throw error;track("magic_link_requested",{flow:"sign_up"});setSent(true);setMessage("A secure sign-in link has been sent. Open it to verify your email and create your workspace.");
  }catch(e){setMessage(e instanceof Error?e.message:"The account link could not be sent.");}
  finally{setBusy(false);}
 }
 return <form onSubmit={submit} style={{display:"grid",gap:12}}>
  <label className="eyebrow" htmlFor="signup-name">YOUR NAME</label><input id="signup-name" className="field" value={name} onChange={e=>setName(e.target.value)} autoComplete="name" placeholder="Full name" maxLength={100} required/>
  <label className="eyebrow" htmlFor="signup-email">WORK EMAIL</label><input id="signup-email" className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="name@company.com" required/>
  {message&&<div className="panel" style={{padding:14}} role={sent?"status":"alert"}><p className={sent?"muted":"error-text"} style={{fontSize:12}}>{message}</p></div>}
  <button className="button primary" disabled={busy||sent}>{busy?"Sending secure link…":sent?"Link sent":"Create account with email"}</button>
  <p className="muted" style={{fontSize:11}}>No password. Your email link verifies access.</p>
  <a className="muted" href="/login">Already have an account? Sign in</a>
 </form>;
}
