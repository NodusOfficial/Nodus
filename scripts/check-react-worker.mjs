import { readFile } from "node:fs/promises";

const worker=await readFile("_worker.js","utf8");
const wrangler=await readFile("wrangler.toml","utf8");
if(/^\[ai\]/m.test(wrangler))throw new Error("External Workers AI binding must remain disabled.");
const firstLine=worker.slice(0,worker.indexOf("\n"));
if(!firstLine.startsWith("const STATIC_ASSETS = ")||!firstLine.endsWith(";"))throw new Error("Worker static asset manifest is missing or malformed");
const assets=JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length,-1));
const routeStart=worker.indexOf("const routeAssets = "),routeEnd=routeStart<0?-1:worker.indexOf("};",routeStart);
if(routeStart<0||routeEnd<0)throw new Error("Worker route map is missing");
const routes=JSON.parse(worker.slice(routeStart+"const routeAssets = ".length,routeEnd+1));

const expectedRoutes={
 "/founder":"founder.html","/customer.html":"customer.html","/customer-sales":"customer-sales.html",
 "/customer-sales.html":"customer-sales.html","/customers.html":"customers.html","/sales.html":"sales.html",
 "/assurance":"assurance.html","/operations":"assurance.html","/work":"assurance.html",
 "/research":"research.html","/research/assurance":"research-assurance.html",
 "/research/orchestration":"research-orchestration.html","/agent":"agent.html","/pilot":"index.html"
};
for(const [path,asset] of Object.entries(expectedRoutes))if(routes[path]!==asset)throw new Error("Incorrect Worker route "+path+": "+String(routes[path]));

const html=assets["index.html"];
if(typeof html!=="string"||!html.includes("<title>Vishn AI — Intelligence for business operations</title>"))throw new Error("Vishn AI homepage is missing or stale.");
if(/NODUS|Qwen|Llama|Claude/i.test(html))throw new Error("Homepage contains stale brand or external-model positioning.");

for(const path of ["vishn.css","vishn.js","research.html","research-assurance.html","research-orchestration.html","assurance.html","assurance.css","assurance.js","agent.html","agent.css","agent.js","engine/commercial-assurance.js","engine/independent-orchestrator.js","engine/csv.js"]){
 if(typeof assets[path]!=="string"||!assets[path].length)throw new Error("Vishn AI asset is missing from Worker manifest: "+path);
}
for(const path of ["micro-work.html","micro-work.js","micro-work.css"])if(typeof assets[path]==="string")throw new Error("Legacy model-assisted workbench must not be published: "+path);

const product=assets["assurance.html"],productScript=assets["assurance.js"];
for(const id of ["leads","invoices","payments","contracts","commitments","analyse","agent-list","work-product-list"])if(!product.includes('id="'+id+'"'))throw new Error("Vishn Operations is missing product control "+id);
if(!productScript.includes("runIndependentOrchestration")||!productScript.includes("parseCsvRecords")||/Workers AI|env\.AI|\/api\/chat|fetch\s*\(/i.test(productScript))throw new Error("Operations must use the local independent orchestrator and CSV parser.");
if(!assets["engine/independent-orchestrator.js"].includes("model_calls:0")||!assets["engine/independent-orchestrator.js"].includes("Promise.allSettled"))throw new Error("Independent specialist runtime is not model-free or parallel.");
if(!assets["engine/csv.js"].includes("parseCsvRecords"))throw new Error("Local CSV parser is missing.");

const research=assets["research.html"];
if(!research.includes("Research Note 001")||!research.includes("Research Note 002")||!research.includes("/research/orchestration"))throw new Error("Research index must publish both implementation notes.");
if(!assets["research-assurance.html"].includes("ENGINEERING RESEARCH NOTE 001")||!assets["research-orchestration.html"].includes("ENGINEERING RESEARCH NOTE 002"))throw new Error("Research note pages are missing.");

const agentPage=assets["agent.html"],agentScript=assets["agent.js"];
for(const key of ["receivables_agent","pipeline_agent","commitments_agent","opportunity_agent"])if(!agentPage.includes('data-agent="'+key+'"')||!agentScript.includes(key))throw new Error("Agent demo card does not match orchestrator key: "+key);
if(!agentScript.includes("record_id")||!worker.includes("/api/demo/independent-orchestration"))throw new Error("Agent demo source references or orchestration endpoint are missing.");

if(typeof assets["founder.html"]!=="string"||routes["/founder"]!=="founder.html")throw new Error("Founder console route is missing.");
if(typeof assets["customer-sales-import-loader.js"]!=="string"||!assets["customer-sales.html"].includes("customer-sales-import-loader.js"))throw new Error("Customer sales CSV parser loader is missing.");
for(const asset of ["customer-workspace.css","customer-workspace-ui.js","customer-sales-import.js"])if(typeof assets[asset]!=="string")throw new Error("Missing customer sales dependency: "+asset);
for(const [asset,path] of [["customer.html","/customer.html"],["customer-sales.html","/customer-sales.html"],["customers.html","/customers.html"],["sales.html","/sales.html"]])if(typeof assets[asset]!=="string"||!routes[path])throw new Error("Missing customer/founder asset route: "+asset);

console.log("Verified Vishn AI website, research notes, local Operations product and independent specialist demonstration.");
