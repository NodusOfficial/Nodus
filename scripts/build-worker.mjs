import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","nodus-theme.css","nodus-theme.js","nodus-premium.css","nodus-premium.js","micro-work.html","micro-work.js","micro-work.css","model-uno.html","model-uno.js","model-uno.css","experience.css","experience.js","nodus-site.css","nodus-site.js","nodus-redesign.css","nodus-redesign.js","nodus-home.css","nodus-experience.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","nodus-system.css","nodus-system.js","sales-engine.js","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
  "system.html","pipeline-check.html","pipeline-check.js","site.css","site.js","insights/pipeline-hygiene.html",
  "robots.txt","sitemap.xml","llms.txt","platform.html","pilot.html",
  "desktop-download.html",
  "assets/nodus-mark.svg","nodus-mark.svg","nodus-lockup.svg",
  "nodus-desk.css","nodus-desk.js",
  "how-it-works.html","operating-cycle.html","operating-cycle.js","product.html","intelligence.html","product-assets.html","docs.html",
];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");
// Keep one canonical brand asset across every public and authenticated surface.
for (const [path, content] of Object.entries(assets)) {
  if (path.endsWith(".html")) assets[path] = content.replaceAll("/assets/nodus-logo.png", "/assets/nodus-mark.svg");
}
// Shared finishing layer is intentionally limited to public pages; workspace and auth
// surfaces keep their own interaction and styling contracts.
const publicPages = [
  "product.html","intelligence.html","product-assets.html","docs.html",
  "trust.html","agent.html","architecture.html",
  "assessment.html","system.html","pipeline-check.html","pilot.html","how-it-works.html",
  "operating-cycle.html","insights/pipeline-hygiene.html","privacy.html","terms.html"
];
for (const path of publicPages) {
  const html = assets[path];
  if (!html || !html.includes("</head>")) continue;
  if (!html.includes("/nodus-premium.css")) {
    assets[path] = html.replace("</head>", '<link rel="stylesheet" href="/nodus-premium.css">\n</head>');
  }
  if (!assets[path].includes("/nodus-motion.css")) {
    assets[path] = assets[path].replace("</head>", '<link rel="stylesheet" href="/nodus-motion.css">' + String.fromCharCode(10) + '</head>');
  }
  if (!assets[path].includes("/nodus-premium.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/nodus-premium.js"></script>\n</body>');
  }
  if (!assets[path].includes("/nodus-motion.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/nodus-motion.js"></script>' + String.fromCharCode(10) + '</body>');
  }
  if (!assets[path].includes("/nodus-theme.css")) {
    assets[path] = assets[path].replace("</head>", '<link rel="stylesheet" href="/nodus-theme.css">' + String.fromCharCode(10) + '</head>');
  }
  if (!assets[path].includes("/nodus-theme.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/nodus-theme.js"></script>' + String.fromCharCode(10) + '</body>');
  }
}

// The public workbench is the product homepage; no concept-dashboard shell is shipped.
assets["index.html"] = assets["model-uno.html"];

// The public live synthetic demonstration is handled by the Worker API route /api/demo/operating-cycle.
const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const guestImport = 'import { handleGuestRenewal } from "./engine/guest-renewal.js";';
const unoImport = 'import { analyzeBusinessReality } from "./engine/model-uno.js";';
if (!worker.includes(guestImport)) {
  worker = worker.replace('import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";',
    'import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";\n' + guestImport);
}
if (!worker.includes(unoImport)) worker = worker.replace(guestImport, guestImport + '\n' + unoImport);
const unoRoute = "  if(path===\"/api/model-uno/analyse\"&&method===\"POST\"){\n    const origin=request.headers.get(\"Origin\");\n    if(origin){try{if(new URL(origin).origin!==url.origin)return json({error:\"Origin not allowed\"},403)}catch{return json({error:\"Invalid origin\"},403)}}\n    if(!(request.headers.get(\"content-type\")||\"\").toLowerCase().includes(\"application/json\"))return json({error:\"JSON required\"},415);\n    const rate=await enforceRateLimit(request,db,env,\"model-uno-analysis\",8,60*60*1000);\n    if(rate.unavailable)return json({error:\"NODUS usage protection is unavailable. No analysis was started.\"},503);\n    if(!rate.allowed)return json({error:\"Analysis allowance used for this hour. Try again later.\"},429,{\"retry-after\":String(rate.retryAfter)});\n    let body;try{body=await readJson(request,14000)}catch(error){return json({error:error.message},400)}\n    const input=typeof body?.input===\"string\"?body.input.trim():\"\";\n    if(!input||input.length>12000)return json({error:\"Supply business material between 1 and 12,000 characters.\"},400);\n    const analysis=analyzeBusinessReality(input);\n    return json({ok:true,analysis});\n  }";
if (!worker.includes('/api/model-uno/analyse')) worker = worker.replace('  if (path === "/api/leads" && method === "POST") {', unoRoute + "\n  if (path === \"/api/leads\" && method === \"POST\") {");
// Retire the old public LLM endpoint. Public work now goes through Model UNO only.
const legacyPublicStart = '  if(path==="/api/public/work"&&method==="POST"){';
const legacyPublicEnd = '\n  if (path === "/api/leads" && method === "POST") {';
const legacyStartIndex = worker.indexOf(legacyPublicStart);
const legacyEndIndex = worker.indexOf(legacyPublicEnd, legacyStartIndex);
if (legacyStartIndex >= 0 && legacyEndIndex > legacyStartIndex) {
  worker = worker.slice(0, legacyStartIndex) +
    '  if(path==="/api/public/work"&&method==="POST"){ return json({error:"This model-backed endpoint has been retired. Use /api/model-uno/analyse."},410); }' +
    worker.slice(legacyEndIndex);
}
const guestRoute = '  if(path==="/api/guest/renewal") return handleGuestRenewal(request, env);';
if (!worker.includes(guestRoute)) {
  worker = worker.replace('  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);',
    '  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);\n' + guestRoute);
}
// Public health describes the independent Model UNO runtime, not an external model binding.
worker = worker.replace('const publicServiceReady = Boolean(db && env.AI && typeof env.AI.run === "function");','const publicServiceReady = Boolean(db);');
worker = worker.replaceAll('"public-micro-work-available"', '"model-uno-available"');
worker = worker.replaceAll('"open-public-micro-work"', '"independent-model-uno"');
worker = worker.replace('publicMicroWork: publicServiceReady,','modelUno: publicServiceReady,\n        externalModels: false,');
worker = worker.replace('taskTypes: ["analyze","summarize","compare","plan","extract","classify"],','taskTypes: ["commitment_detection","deadline_extraction","owner_detection","risk_triage"],');
worker = worker.replace('maximumInputCharacters: 8000,','maximumInputCharacters: 12000,');
worker = worker.replace('NODUS accepts anonymous, bounded micro-work tasks. Each task is processed independently; inputs and outputs are not saved to a personal workspace. Continuous business monitoring, persistent memory, integrations and external execution are not included in the public micro-work release.','NODUS Model UNO runs bounded deterministic business-reality analysis. It does not require an external model. Persistent business memory, continuous monitoring, integrations and external execution are not included in this release.');
worker = worker.replace('The public micro-work service is not ready. Both the database-backed usage protection and Workers AI service must be available.','The Model UNO service is not ready. Database-backed usage protection must be available.');

const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
const newRoutes = 'const routeAssets = { "/billing":"index.html", "/billing.html":"index.html", "/billing/return":"index.html", "/billing/cancel":"index.html", "/billing/complete":"index.html", "/billing-return.html":"index.html", "/billing-cancel.html":"index.html", "/billing-complete.html":"index.html", "/access":"index.html", "/access.html":"index.html", "/work":"index.html", "/workspace":"index.html", "/workspace.html":"index.html", "/feed":"index.html", "/opportunities":"index.html", "/commitments":"index.html", "/risks":"index.html", "/clients":"index.html", "/projects":"index.html", "/tasks":"index.html", "/memory":"index.html", "/insights":"index.html", "/reports":"index.html", "/daily-briefings":"index.html", "/weekly-reports":"index.html", "/settings":"index.html", "/assets":"index.html", "/intelligence":"index.html", "/customer.html":"index.html", "/customer-sales.html":"index.html", "/customers.html":"index.html", "/founder.html":"index.html", "/sales.html":"index.html", "/product":"product.html", "/intelligence-system":"intelligence.html", "/product-assets":"product-assets.html", "/work-products":"product-assets.html", "/docs":"docs.html", "/trust":"trust.html", "/signup":"index.html", "/signup.html":"index.html", "/how-it-works":"product.html", "/architecture":"product.html", "/system":"product.html", "/platform":"product.html", "/agent":"intelligence.html", "/engagement":"index.html", "/pricing":"index.html", "/pricing.html":"index.html", "/demo":"index.html", "/demo.html":"index.html", "/contact":"index.html", "/contact.html":"index.html" };';
const routeMapPattern = /const routeAssets = \{[^}]*\};/;
if (!routeMapPattern.test(worker)) throw new Error("Expected routeAssets declaration was not found");
worker = worker.replace(routeMapPattern, newRoutes);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
