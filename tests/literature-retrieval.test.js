import test from "node:test";
import assert from "node:assert/strict";
import {normalizeCrossrefWork,createCrossrefSearch,persistAutonomousResearchRecord,readAutonomousResearchSources,getAutonomousResearchSummary} from "../engine/literature-retrieval.js";
const sample={DOI:"10.1234/ABC.001",title:["A Study of Evidence and Memory"],author:[{given:"Ada",family:"Lovelace"},{family:"Turing"}],published:{"date-parts":[[2024,3,9]]},abstract:"<jats:p>Evidence &amp; memory <em>systems</em>.</jats:p>",publisher:"Example Press",URL:"https://doi.org/10.1234/ABC.001"};
test("normalizes Crossref metadata without claiming verification",()=>{
 const item=normalizeCrossrefWork(sample);assert.equal(item.title,"A Study of Evidence and Memory");assert.equal(item.doi,"10.1234/abc.001");assert.deepEqual(item.authors,["Ada Lovelace","Turing"]);assert.equal(item.published_at,"2024-03-09");assert.equal(item.abstract,"Evidence & memory systems.");assert.equal(normalizeCrossrefWork({title:["Missing DOI"]}),null);
});
test("queries only Crossref and bounds results",async()=>{
 let requested;const search=createCrossrefSearch({fetchImpl:async(url,options)=>{requested={url:new URL(url),options};return{ok:true,text:async()=>JSON.stringify({message:{items:[sample,sample]}})}}});
 const rows=await search("evidence provenance memory",{limit:3});assert.equal(requested.url.origin,"https://api.crossref.org");assert.equal(requested.url.pathname,"/works");assert.equal(requested.url.searchParams.get("rows"),"3");assert.equal(requested.options.method,"GET");assert.equal(rows.length,1);
});
test("filters Crossref keyword matches that do not overlap the research question",async()=>{
 const relevant={...sample,title:["Governed Memory for Autonomous Agents"],abstract:"Provenance and temporal validity are required for evidence retrieval."};
 const irrelevant={...sample,DOI:"10.9999/solar",title:["Solar energy and environmental protection"],abstract:"A school project about renewable energy."};
 const search=createCrossrefSearch({fetchImpl:async()=>({ok:true,text:async()=>JSON.stringify({message:{items:[irrelevant,relevant]}})})});
 const rows=await search("AI agent memory provenance temporal retrieval evaluation",{limit:5});
 assert.equal(rows.length,1);
 assert.equal(rows[0].doi,"10.1234/abc.001");
 assert.ok(rows[0].relevance_score>=0.3);
});
test("rejects short queries and invalid result limits",async()=>{
 const search=createCrossrefSearch({fetchImpl:async()=>({ok:true,text:async()=>"{}"})});await assert.rejects(()=>search("x"),/three characters/);await assert.rejects(()=>search("research",{limit:6}),/1..5/);
});
test("records HTTP and malformed JSON failures",async()=>{
 const http=createCrossrefSearch({fetchImpl:async()=>({ok:false,status:503})});await assert.rejects(http("evidence systems"),e=>e.code==="CROSSREF_HTTP_ERROR");
 const invalid=createCrossrefSearch({fetchImpl:async()=>({ok:true,text:async()=>"not-json"})});await assert.rejects(invalid("evidence systems"),e=>e.code==="CROSSREF_INVALID_JSON");
});
test("timeout aborts the provider request",async()=>{
 let aborted=false;const search=createCrossrefSearch({timeoutMs:500,fetchImpl:(_u,o)=>new Promise((resolve,reject)=>o.signal.addEventListener("abort",()=>{aborted=true;reject(new Error("aborted"))}))});
 await assert.rejects(search("evidence retrieval"),e=>e.code==="CROSSREF_TIMEOUT");assert.equal(aborted,true);
});
test("persists cycle and source metadata idempotently",()=>{
 const calls=[];const sql={exec:(statement,...params)=>{calls.push({statement,params});return{toArray:()=>[],one:()=>({count:0})}}};
 const record={record_type:"vishn_autonomous_research_cycle",cycle_id:"lit-1",generated_at:"2026-12-25T00:00:00.000Z",status:"completed",gaps_discovered:1,sources_retrieved:1,sources:[{source_id:"doi:10.1234/abc",gap_id:"external-evidence",title:"A paper",doi:"10.1234/abc",url:"https://doi.org/10.1234/abc",retrieved_at:"2026-12-25T00:00:00.000Z",epistemic_status:"retrieved_unverified"}]};
 assert.deepEqual(persistAutonomousResearchRecord(sql,record),{cycle_id:"lit-1",sources_persisted:1});assert.equal(calls.length,2);assert.match(calls[0].statement,/INSERT OR REPLACE INTO autonomous_research_cycles/);assert.match(calls[1].statement,/INSERT OR IGNORE INTO research_sources/);
});
test("bounds reads and exposes metadata as unverified",()=>{
 const sql={exec:statement=>{if(statement.includes("COUNT(*)"))return{one:()=>({count:2})};if(statement.includes("SELECT source_id"))return{toArray:()=>[]};return{toArray:()=>[{generated_at:"2026-12-25T00:00:00.000Z",status:"completed",sources_retrieved:4}]}}};
 assert.deepEqual(readAutonomousResearchSources(sql,100),[]);const summary=getAutonomousResearchSummary(sql);assert.equal(summary.source_status,"retrieved_unverified");assert.match(summary.boundary,/Full-text review/);
});
