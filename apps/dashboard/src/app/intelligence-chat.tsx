"use client";
import {useEffect,useState} from "react";

type Message={id:string;role:"user"|"assistant"|"system";content:string;metadata?:Record<string,unknown>;created_at?:string};
type Conversation={id:string;title:string;status:string;created_at:string;updated_at:string};
export function IntelligenceChat({plan,accessStatus}:{plan:string;accessStatus:string}){
 const [conversations,setConversations]=useState<Conversation[]>([]);
 const [conversationId,setConversationId]=useState<string|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState("");
 const [loading,setLoading]=useState(true);
 const [sending,setSending]=useState(false);
 const [mode,setMode]=useState<"free"|"advanced">(paid?"advanced":"free");
 const [notice,setNotice]=useState("");
 const paid=accessStatus==="active"&&(plan==="starter"||plan==="growth");
 async function load(id?:string|null){
  setLoading(true);setNotice("");
  try{const url=id?"/api/intelligence?conversationId="+encodeURIComponent(id):"/api/intelligence";const r=await fetch(url);const j=await r.json();if(!r.ok)throw new Error(j.error??"Could not load Central Intelligence.");setConversations(j.conversations??[]);setConversationId(j.conversationId??null);setMessages(j.messages??[]);}
  catch(e){setNotice(e instanceof Error?e.message:"Could not load the conversation.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function send(e:React.FormEvent){
  e.preventDefault();const message=draft.trim();if(!message||sending)return;
  setSending(true);setNotice("");setDraft("");
  const optimistic:Message={id:"pending-"+Date.now(),role:"user",content:message};
  setMessages(old=>[...old,optimistic]);
  try{
   const r=await fetch("/api/intelligence",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message,conversationId,mode})});
   const j=await r.json();
   if(!r.ok)throw new Error(j.error??"Central Intelligence could not complete the request.");
   setConversationId(j.conversationId);setMessages(old=>[...old.filter(x=>x.id!==optimistic.id),j.userMessage,j.assistantMessage]);setConversations(old=>{const found=old.find(x=>x.id===j.conversationId);return found?old:[{id:j.conversationId,title:message.slice(0,112),status:"open",created_at:new Date().toISOString(),updated_at:new Date().toISOString()},...old];});
  }catch(e){setMessages(old=>old.filter(x=>x.id!==optimistic.id));setDraft(message);setNotice(e instanceof Error?e.message:"The request failed.");}
  finally{setSending(false);}
 }
 function fresh(){setConversationId(null);setMessages([]);setDraft("");setNotice("");}
 return <section className="panel" style={{padding:22,marginTop:18}}>
  <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
   <div><div className="eyebrow">CENTRAL INTELLIGENCE</div><h2 style={{fontSize:24,margin:"7px 0 3px"}}>Talk to NODUS</h2><p className="muted" style={{fontSize:12,margin:0}}>One intelligence interface. Your business context is already connected.</p></div>
   <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
    {paid&&<select className="field" aria-label="Intelligence mode" value={mode} onChange={e=>setMode(e.target.value as "free"|"advanced")} style={{width:"auto"}}><option value="free">Standard</option><option value="advanced">Advanced</option></select>}
    <button type="button" className="button" onClick={fresh}>New conversation</button>
   </div>
  </div>
  <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:10,marginTop:16}}>
   <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>{conversations.slice(0,5).map(c=><button type="button" key={c.id} className="button" onClick={()=>void load(c.id)} style={{maxWidth:220,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",borderColor:c.id===conversationId?"var(--gold)":undefined}}>{c.title}</button>)}</div>
   <div aria-live="polite" style={{minHeight:160,maxHeight:360,overflowY:"auto",display:"grid",alignContent:"start",gap:12,padding:"12px 0",borderTop:"1px solid var(--line)",borderBottom:"1px solid var(--line)"}}>
    {loading?<p className="muted" style={{fontSize:13}}>Loading business context…</p>:messages.length?messages.map(m=><article key={m.id} style={{maxWidth:"92%",justifySelf:m.role==="user"?"end":"start",background:m.role==="user"?"var(--panel-2)":"transparent",border:"1px solid var(--line)",borderRadius:14,padding:"11px 14px"}}>
      <div className="eyebrow">{m.role==="user"?"YOU":"NODUS · CENTRAL INTELLIGENCE"}</div><p style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7,margin:"7px 0 0"}}>{m.content}</p>
      {m.metadata?.published!==undefined&&<p className="muted" style={{fontSize:10,margin:"8px 0 0"}}>{String(m.metadata.published)} verified · {String(m.metadata.rejected??0)} withheld</p>}
    </article>):<div style={{padding:"20px 4px"}}><strong style={{fontSize:14}}>Your business is the context. Your message is the direction.</strong><p className="muted" style={{fontSize:13,lineHeight:1.7,maxWidth:620}}>Ask what needs attention, request an opportunity review, challenge a recommendation, or give NODUS an objective. Central Intelligence will use the records in this workspace and return evidence-backed findings.</p><p className="muted" style={{fontSize:11}}>NODUS cannot see disconnected email, CRM or calendar systems. It will tell you when the available records are insufficient.</p></div>}
   </div>
   <form onSubmit={send} style={{display:"grid",gap:9}}>
    <textarea className="field" rows={2} maxLength={4000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Ask about priorities, risks, opportunities, or give NODUS a business objective…" disabled={sending||loading} style={{resize:"vertical",lineHeight:1.6}}/>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}><span className="muted" style={{fontSize:10}}>{mode==="advanced"?"Advanced analysis · subject to plan limits":"Standard intelligence · deterministic analysis"}</span><button className="button primary" disabled={sending||loading||!draft.trim()}>{sending?"NODUS is working…":"Send to Central Intelligence ↗"}</button></div>
   </form>
   {notice&&<p className="error-text" role="alert">{notice}</p>}
  </div>
 </section>;
}
