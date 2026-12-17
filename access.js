(()=>{"use strict";
const cfg=window.NODUS_SUPABASE_CONFIG;
const status=document.getElementById("access-status");
const form=document.getElementById("access-form");
if(!window.supabase||!cfg||!form){
  if(status)status.textContent="Authentication could not be initialized. Refresh the page or contact support.";
  return;
}
const environmentNote=document.getElementById("environment-note");
const localHost=["localhost","127.0.0.1"].includes(location.hostname);
if(environmentNote&&localHost)environmentNote.textContent="Local development: sign-in links return to this same address. Keep this app open and complete sign-in in the same browser.";
const client=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:"pkce"}});
(async()=>{
  const {data,error}=await client.auth.getSession();
  if(!error&&data?.session)location.replace("/daily-briefings");
})();
form.addEventListener("submit",async event=>{
  event.preventDefault();
  const email=document.getElementById("email").value.trim();
  const button=form.querySelector("button");
  if(!email){status.textContent="Enter your email address.";return;}
  button.disabled=true;
  status.textContent="Sending secure sign-in link…";
  try{
    const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:new URL("/auth/callback",location.origin).toString(),shouldCreateUser:true,data:{}}});
    if(error)throw error;
    status.textContent="Secure link sent. Open it in the same browser where you requested it. NODUS will confirm your session before opening the workspace.";
    if(environmentNote&&localHost)environmentNote.textContent="Local development: the callback returns to this address. Keep this app open while completing sign-in.";
  }catch(error){
    status.textContent=String(error?.message||"The sign-in link could not be sent.");
  }finally{
    button.disabled=false;
  }
});
})();