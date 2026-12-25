/**
 * Bounded Crossref metadata retrieval. Metadata remains unverified until reviewed.
 * This adapter does not download, read, or synthesise paper contents.
 */
const clean=(v,max=500)=>String(v??"").replace(/\s+/g," ").trim().slice(0,max);
function stripMarkup(v){return clean(String(v??"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;|&#160;/g," ").replace(/\s+([.,;:!?])/g,"$1"),3000)}
function formatDateParts(parts){
 if(!Array.isArray(parts)||!Array.isArray(parts[0]))return null;
 const [y,m=1,d=1]=parts[0].map(Number);
 if(!Number.isInteger(y)||y<1000||y>9999||!Number.isInteger(m)||m<1||m>12||!Number.isInteger(d)||d<1||d>31)return null;
 return new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10);
}
export function normalizeCrossrefWork(item){
 if(!item||typeof item!=="object")return null;
 const title=clean(Array.isArray(item.title)?item.title[0]:item.title);
 const doi=clean(item.DOI,300).toLowerCase();
 if(!title||!/^10\.\d{4,9}\/.+/.test(doi))return null;
 const authors=(Array.isArray(item.author)?item.author:[]).map(a=>clean([a?.given,a?.family].filter(Boolean).join(" "),120)).filter(Boolean).slice(0,20);
 const date=formatDateParts(item.published?.["date-parts"]||item["published-print"]?.["date-parts"]||item.created?.["date-parts"]);
 return {title,doi,authors,published_at:date,abstract:stripMarkup(item.abstract),publisher:clean(item.publisher,240)||null,url:clean(item.URL,1000)||"https://doi.org/"+doi};
}
const STOPWORDS=new Set(["how","can","could","would","should","the","a","an","and","or","to","of","for","from","with","while","by","into","about","is","are","be","do","does","this","that","on","in","as","at","it","their","we","our","they","you","your","what","which","who","where","when","why","ensure","work"]);
function tokens(value){
 return new Set((String(value??"").toLowerCase().match(/[a-z0-9]+/g)||[]).map(token=>token.endsWith("ies")&&token.length>5?token.slice(0,-3)+"y":token.endsWith("s")&&token.length>4?token.slice(0,-1):token).filter(token=>token.length>1&&!STOPWORDS.has(token)));
}
export function scoreCrossrefRelevance(item,query){
 const queryTokens=tokens(query);
 if(queryTokens.size<2)return {score:0,matched_terms:[]};
 const content=tokens([Array.isArray(item?.title)?item.title.join(" "):item?.title,item?.abstract].join(" "));
 const matched=[...queryTokens].filter(token=>content.has(token));
 return {score:Number((matched.length/queryTokens.size).toFixed(3)),matched_terms:matched};
}
export function createCrossrefSearch({fetchImpl=globalThis.fetch,timeoutMs=8000,maxResponseChars=512000,minRelevance=0.3}={}){
 if(typeof fetchImpl!=="function")throw new TypeError("Crossref search requires fetch.");
 if(!Number.isFinite(timeoutMs)||timeoutMs<500||timeoutMs>15000)throw new RangeError("timeoutMs must be 500..15000.");
 if(!Number.isInteger(maxResponseChars)||maxResponseChars<1024||maxResponseChars>1048576)throw new RangeError("maxResponseChars must be 1024..1048576.");
 if(!Number.isFinite(minRelevance)||minRelevance<0||minRelevance>1)throw new RangeError("minRelevance must be 0..1.");
 return async function searchSources(query,{limit=5}={}){
  const q=clean(query,300);if(q.length<3)throw new TypeError("Literature query must contain at least three characters.");
  if(!Number.isInteger(limit)||limit<1||limit>5)throw new RangeError("Crossref result limit must be 1..5.");
  const url=new URL("https://api.crossref.org/works");
  url.searchParams.set("query.bibliographic",q);url.searchParams.set("rows",String(limit));
  url.searchParams.set("select","DOI,title,author,published,published-print,created,abstract,publisher,URL");
  const controller=new AbortController();let timer;
  try{
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();const e=new Error("Crossref request exceeded the configured timeout.");e.code="CROSSREF_TIMEOUT";reject(e)},timeoutMs)});
   const response=await Promise.race([Promise.resolve().then(()=>fetchImpl(url.toString(),{method:"GET",signal:controller.signal,headers:{accept:"application/json","user-agent":"VishnResearchRuntime/0.1 (+https://github.com/Vishn-AI/VishnAI)"}})),timeout]);
   if(!response?.ok){const e=new Error("Crossref returned HTTP "+Number(response?.status||0)+".");e.code="CROSSREF_HTTP_ERROR";throw e}
   const raw=await Promise.race([Promise.resolve().then(()=>response.text()),timeout]);if(raw.length>maxResponseChars){const e=new Error("Crossref response exceeded the configured size limit.");e.code="CROSSREF_RESPONSE_TOO_LARGE";throw e}
   let payload;try{payload=JSON.parse(raw)}catch{const e=new Error("Crossref returned invalid JSON.");e.code="CROSSREF_INVALID_JSON";throw e}
   const seen=new Set();return (Array.isArray(payload?.message?.items)?payload.message.items:[]).map(raw=>{
    const item=normalizeCrossrefWork(raw);if(!item)return null;
    const relevance=scoreCrossrefRelevance(raw,q);
    if(relevance.matched_terms.length<2||relevance.score<minRelevance)return null;
    return {...item,retrieval_query:q,relevance_score:relevance.score,relevance_matched_terms:relevance.matched_terms,relevance_method:"lexical_overlap_v1"};
   }).filter(item=>{if(!item||seen.has(item.doi))return false;seen.add(item.doi);return true}).slice(0,limit);
  }finally{if(timer)clearTimeout(timer)}
 };
}
export function persistAutonomousResearchRecord(sql,record){
 if(!sql||typeof sql.exec!=="function")throw new TypeError("A Durable Object SQL interface is required.");
 if(!record||record.record_type!=="vishn_autonomous_research_cycle"||!record.cycle_id)throw new TypeError("A valid autonomous research record is required.");
 sql.exec("INSERT OR REPLACE INTO autonomous_research_cycles (cycle_id, generated_at, status, gaps_discovered, sources_retrieved, record_json) VALUES (?, ?, ?, ?, ?, ?)",record.cycle_id,record.generated_at,record.status,record.gaps_discovered,record.sources_retrieved,JSON.stringify(record));
 for(const s of Array.isArray(record.sources)?record.sources:[])sql.exec("INSERT OR IGNORE INTO research_sources (source_id, cycle_id, gap_id, title, doi, url, retrieved_at, epistemic_status, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",s.source_id,record.cycle_id,s.gap_id,s.title,s.doi,s.url,s.retrieved_at,s.epistemic_status,JSON.stringify(s));
 return {cycle_id:record.cycle_id,sources_persisted:Array.isArray(record.sources)?record.sources.length:0};
}
export function readAutonomousResearchSources(sql,limit=20){
 if(!sql||typeof sql.exec!=="function")throw new TypeError("A Durable Object SQL interface is required.");
 const n=Math.max(1,Math.min(50,Math.trunc(Number(limit)||20)));
 return sql.exec("SELECT source_id, cycle_id, gap_id, title, doi, url, retrieved_at, epistemic_status, metadata_json FROM research_sources ORDER BY retrieved_at DESC LIMIT ?",n).toArray().map(row=>({...row,metadata:JSON.parse(row.metadata_json)}));
}
export function getAutonomousResearchSummary(sql){
 if(!sql||typeof sql.exec!=="function")throw new TypeError("A Durable Object SQL interface is required.");
 const cycles=Number(sql.exec("SELECT COUNT(*) AS count FROM autonomous_research_cycles").one().count||0);
 const sources=Number(sql.exec("SELECT COUNT(*) AS count FROM research_sources").one().count||0);
 const latest=sql.exec("SELECT generated_at, status, sources_retrieved FROM autonomous_research_cycles ORDER BY generated_at DESC LIMIT 1").toArray()[0]||null;
 return {cycles_recorded:cycles,sources_retrieved:sources,latest_cycle:latest,source_status:sources?"retrieved_unverified":"no_sources_retrieved",relevance_filter:"Lexical overlap only; it is a retrieval filter, not semantic relevance verification.",boundary:"Crossref metadata only. Full-text review, relevance verification and claim synthesis are not automated."};
}
