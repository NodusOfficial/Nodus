"use client";
import {useState} from "react";
import {createBrowserClient} from "@supabase/ssr";
import {track} from "@/lib/analytics";
export function LoginForm(){
 const[email,setEmail]=useState("");const[error,setError]=useState("");const[busy,setBusy]=useState(false);const[sent,setSent]=useState(false);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError("");setSent(false);
  try{const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Supabase is not configured.");const supabase=createBrowserClient(url,key);
   const{error}=await supabase.auth.signInWithOtp({email:email.trim().toLowerCase(),options:{shouldCreateUser:false,emailRedirectTo:window.location.origin+"/auth/confirm"}});
   if(error)throw error;track("magic_link_requested",{flow:"sign_in"});setSent(true);
  }catch(err){setError(err instanceof Error?err.message:"The sign-in link could not be sent.");}
  finally{setBusy(false);}
 }
 return <form onSubmit={submit} style={{display:"grid",gap:12}}>
  <label className="eyebrow" htmlFor="login-email">WORK EMAIL</label><input id="login-email" className="field" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com" required/>
  {error&&<p className="error-text" role="alert">{error}</p>}
  {sent&&<div className="panel" role="status" style={{padding:14}}><strong>Check your inbox.</strong><p className="muted" style={{fontSize:12}}>A secure sign-in link was sent to {email}. Open it on this device to continue.</p></div>}
  <button className="button primary" disabled={busy||sent}>{busy?"Sending secure link…":sent?"Link sent":"Email me a sign-in link"}</button>
  <p className="muted" style={{fontSize:11}}>Passwordless access. The link expires and can be used once.</p>
 </form>;
}
