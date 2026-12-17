(()=>{"use strict";
const title=document.getElementById("callback-title");
const status=document.getElementById("callback-status");
const errorBox=document.getElementById("callback-error");
const retry=document.getElementById("callback-retry");
const cfg=window.NODUS_SUPABASE_CONFIG;
const fail=message=>{
  title.textContent="We could not establish your session.";
  status.textContent="The email link opened, but NODUS did not receive a valid workspace session.";
  errorBox.textContent=message;
  retry.hidden=false;
  const clean=new URL(location.href);
  clean.search="";
  clean.hash="";
  history.replaceState({},"",clean.pathname);
};
(async()=>{
  if(!window.supabase||!cfg){
    fail("Authentication could not initialize. Refresh the page and request a new link.");
    return;
  }
  const client=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:"pkce"}});
  const url=new URL(location.href);
  const hash=new URLSearchParams(url.hash.slice(1));
  const providerError=url.searchParams.get("error_description")||hash.get("error_description")||url.searchParams.get("error")||hash.get("error");
  if(providerError){fail(providerError);return;}
  try{
    let session=null;
    const code=url.searchParams.get("code");
    const flowId=url.searchParams.get("sb_flow_id");
    const tokenHash=url.searchParams.get("token_hash")||hash.get("token_hash");
    const type=url.searchParams.get("type")||hash.get("type")||"email";
    if(code){
      const {data,error}=await client.auth.exchangeCodeForSession(code,flowId?{flowId}:undefined);
      if(error)throw error;
      session=data?.session||null;
    }else if(tokenHash){
      const {data,error}=await client.auth.verifyOtp({token_hash:tokenHash,type});
      if(error)throw error;
      session=data?.session||null;
    }else{
      const {data,error}=await client.auth.getSession();
      if(error)throw error;
      session=data?.session||null;
    }
    if(!session)throw new Error("No active session was returned. Request a new sign-in link and open it in the same browser where you requested it.");
    title.textContent="Email confirmed.";
    status.textContent="Your session is ready. Opening your workspace…";
    history.replaceState({},"",url.pathname);
    location.replace("/daily-briefings");
  }catch(error){
    const raw=String(error?.message||"Authentication could not be completed.");
    const message=/code verifier|pkce|flow state|verifier/i.test(raw)
      ?"This link was opened in a different browser session. Return to the browser where you requested it, request a fresh link, then open that link in the same browser."
      :raw;
    fail(message);
  }
})();
})();