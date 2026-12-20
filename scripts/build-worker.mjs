import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","research.html","assurance.html","assurance.css","assurance.js","engine/commercial-assurance.js","engine/operational-kernel.js","engine/monitor-state.js","monitor.html","monitor.css","monitor.js","engine/independent-orchestrator.js","sovreth.css","sovreth.js","vishn.css","vishn.js","vishn-premium.css","vishn-premium.js","vishn-motion.css","vishn-motion.js","vishn-theme.css","vishn-theme.js","vishn-expressive.css","assets/vishn-mark.svg","uno-public.css","uno-public.js","contact.html","access.html","access.css","access.js","founder.html","customer.html","customer-sales.html","customer-sales-import.js","customer-sales-import-loader.js","customer-workspace.css","customer-workspace-ui.js","customers.html","sales.html","workspace.html","workspace.css","workspace.js","supabase-config.js","nodus-theme.css","nodus-theme.js","nodus-expressive.css","nodus-premium.css","nodus-premium.js","micro-work.html","micro-work.js","micro-work.css","experience.css","experience.js","nodus-site.css","nodus-site.js","nodus-redesign.css","nodus-redesign.js","nodus-home.css","nodus-experience.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","nodus-system.css","nodus-system.js","sales-engine.js","agent.html","agent.css","agent.js","research-orchestration.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
  "system.html","pipeline-check.html","pipeline-check.js","site.css","site.js","insights/pipeline-hygiene.html",
  "robots.txt","sitemap.xml","llms.txt","platform.html","pilot.html",
  "desktop-download.html",
  "nodus-desk.css","nodus-desk.js",
  "how-it-works.html","operating-cycle.html","operating-cycle.js","product.html","intelligence.html","product-assets.html","docs.html",
];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");
// Use the exact supplied Vishn SVG mark everywhere.
const suppliedLogo = `data:image/svg+xml;base64,${(await readFile("assets/vishn-mark.svg")).toString("base64")}`;
for (const [path, content] of Object.entries(assets)) {
  if (/\.(html|css|js)$/.test(path)) {
    assets[path] = content
      .replaceAll("/assets/vishn-mark.svg", suppliedLogo)
      .replaceAll("/assets/nodus-mark.svg", suppliedLogo)
      .replaceAll("/nodus-mark.svg", suppliedLogo)
      .replaceAll("/nodus-lockup.svg", suppliedLogo)
      .replaceAll('type="image/svg+xml"', 'type="image/png"');
  }
}
// Shared finishing layer is intentionally limited to public pages; workspace and auth
// surfaces keep their own interaction and styling contracts.
const publicPages = [
  "micro-work.html","research.html","product.html","intelligence.html","product-assets.html","docs.html",
  "trust.html","agent.html","architecture.html",
  "assessment.html","system.html","pipeline-check.html","pilot.html","how-it-works.html",
  "operating-cycle.html","insights/pipeline-hygiene.html","privacy.html","terms.html"
];
for (const path of publicPages) {
  const html = assets[path];
  if (!html || !html.includes("</head>")) continue;
  if (!html.includes("/vishn-premium.css")) {
    assets[path] = html.replace("</head>", '<link rel="stylesheet" href="/vishn-premium.css">\n</head>');
  }
  if (!assets[path].includes("/vishn-motion.css")) {
    assets[path] = assets[path].replace("</head>", '<link rel="stylesheet" href="/vishn-motion.css">' + String.fromCharCode(10) + '</head>');
  }
  if (!assets[path].includes("/vishn-premium.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/vishn-premium.js"></script>\n</body>');
  }
  if (!assets[path].includes("/vishn-motion.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/vishn-motion.js"></script>' + String.fromCharCode(10) + '</body>');
  }
  if (!assets[path].includes("/vishn-theme.css")) {
    assets[path] = assets[path].replace("</head>", '<link rel="stylesheet" href="/vishn-theme.css">' + String.fromCharCode(10) + '</head>');
  }
  if (!assets[path].includes("/vishn-expressive.css")) {
    assets[path] = assets[path].replace("</head>", '<link rel="stylesheet" href="/vishn-expressive.css">' + String.fromCharCode(10) + '</head>');
  }
  if (!assets[path].includes("/vishn-theme.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/vishn-theme.js"></script>' + String.fromCharCode(10) + '</body>');
  }
}

// Keep the product website at /; expose the model-assisted task runner at /work and the browser-local, model-independent assurance workbench at /assurance.

// The public live synthetic demonstration is handled by the Worker API route /api/demo/operating-cycle.
const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const guestImport = 'import { handleGuestRenewal } from "./engine/guest-renewal.js";';
if (!worker.includes(guestImport)) {
  worker = worker.replace('import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";',
    'import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";\n' + guestImport);
}

const assuranceImport = 'import { runCommercialAssurance } from "./engine/commercial-assurance.js";';
if (!worker.includes(assuranceImport)) {
  worker = worker.replace(guestImport, guestImport + "\n" + assuranceImport);
}

const operationalImport = 'import { runOperationalIntelligence } from "./engine/operational-kernel.js";';
if (!worker.includes(operationalImport)) {
  worker = worker.replace(assuranceImport, assuranceImport + "\n" + operationalImport);
}

const guestRoute = '  if(path==="/api/guest/renewal") return handleGuestRenewal(request, env);';
if (!worker.includes(guestRoute)) {
  worker = worker.replace('  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);',
    '  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);\n' + guestRoute);
}

const assuranceRoute = [
  '  if(path==="/api/public/assurance-demo"&&method==="GET"){',
  '    const now=new Date(),day=86400000,iso=offset=>new Date(now.getTime()+offset*day).toISOString();',
  '    const result=runCommercialAssurance({workspaceId:"public-synthetic-demonstration",now:now.toISOString(),renewalWindowDays:90,',
  '      invoices:[{id:"demo-invoice-001",number:"DEMO-1042",customer_id:"demo-customer-01",amount:12500,currency:"USD",issued_at:iso(-45),due_at:iso(-20),status:"sent"}],',
  '      payments:[{id:"demo-payment-001",invoice_id:"demo-invoice-001",amount:2500,currency:"USD",received_at:iso(-12)}],',
  '      contracts:[{id:"demo-contract-001",renewal_at:iso(18),notice_deadline_at:iso(-6),annual_value:48000,currency:"USD",status:"active"}],',
  '      commitments:[{id:"demo-commitment-001",title:"Deliver the agreed operating review",due_at:iso(-4),status:"in_progress",value_amount:3000,currency:"USD",evidence_ref:"demo-evidence-001"}]});',
  '    return json({...result,demo:{synthetic:true,model_required:false,customer_data:false,human_review_required:true}});',
  '  }'
].join("\n");
const briefingRoute = '  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);';
if (!worker.includes(assuranceRoute)) worker = worker.replace(briefingRoute, briefingRoute + "\n" + assuranceRoute);

const operationalRoute = [
  '  if(path==="/api/public/operational-intelligence-demo"&&method==="POST"){',
  '    let body;try{body=await request.json()}catch{return json({error:"A valid JSON request body is required"},400)}',
  '    const objective=typeof body.objective==="string"?body.objective.trim().slice(0,1200):"";',
  '    if(!objective)return json({error:"A non-empty objective is required"},400);',
  '    const now=new Date(),day=86400000,iso=offset=>new Date(now.getTime()+offset*day).toISOString();',
  '    const result=runOperationalIntelligence({workspaceId:"public-synthetic-operational-demo",objective,now:now.toISOString(),',
  '      invoices:[{id:"demo-invoice-001",number:"DEMO-1042",customer_id:"demo-customer-01",amount:12500,currency:"USD",issued_at:iso(-45),due_at:iso(-20),status:"sent"}],',
  '      payments:[{id:"demo-payment-001",invoice_id:"demo-invoice-001",amount:2500,currency:"USD",received_at:iso(-12)},{id:"demo-payment-002",invoice_id:"missing-demo-invoice",amount:750,currency:"USD",received_at:iso(-3)}],',
  '      contracts:[{id:"demo-contract-001",customer_id:"demo-customer-01",renewal_at:iso(18),notice_deadline_at:iso(-6),annual_value:48000,currency:"USD",status:"active"}],',
  '      commitments:[{id:"demo-commitment-001",title:"Deliver the agreed operating review",due_at:iso(-4),status:"in_progress",value_amount:3000,currency:"USD",evidence_ref:"demo-evidence-001"}]});',
  '    return json({...result,demo:{synthetic:true,model_required:false,customer_data:false,human_review_required:true}});',
  '  }'
].join("\n");
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
const newRoutes = `const routeAssets = { "/billing":"index.html", "/billing.html":"index.html", "/billing/return":"index.html", "/billing/cancel":"index.html", "/billing/complete":"index.html", "/billing-return.html":"index.html", "/billing-cancel.html":"index.html", "/billing-complete.html":"index.html", "/access":"access.html", "/access.html":"access.html", "/work":"micro-work.html", "/workbench":"micro-work.html", "/assurance":"assurance.html", "/assurance.html":"assurance.html", "/monitor":"monitor.html", "/monitor.html":"monitor.html", "/research":"research.html", "/research.html":"research.html", "/research/orchestration":"research-orchestration.html", "/research-orchestration":"research-orchestration.html", "/workspace":"workspace.html", "/workspace.html":"workspace.html", "/feed":"workspace.html", "/opportunities":"workspace.html", "/commitments":"workspace.html", "/risks":"workspace.html", "/clients":"workspace.html", "/projects":"workspace.html", "/tasks":"workspace.html", "/memory":"workspace.html", "/insights":"workspace.html", "/reports":"workspace.html", "/daily-briefings":"workspace.html", "/weekly-reports":"workspace.html", "/settings":"workspace.html", "/assets":"workspace.html", "/intelligence":"workspace.html", "/control":"workspace.html", "/customer":"customer.html", "/customer.html":"customer.html", "/customer-sales":"customer-sales.html", "/customer-sales.html":"customer-sales.html", "/customers":"customers.html", "/customers.html":"customers.html", "/sales":"sales.html", "/sales.html":"sales.html", "/founder":"founder.html", "/founder.html":"founder.html", "/product":"index.html", "/intelligence-system":"index.html", "/product-assets":"index.html", "/work-products":"index.html", "/docs":"index.html", "/trust":"index.html", "/signup":"access.html", "/signup.html":"access.html", "/how-it-works":"index.html", "/architecture":"index.html", "/system":"index.html", "/platform":"index.html", "/agent":"agent.html", "/agent.html":"agent.html", "/orchestration":"agent.html", "/engagement":"index.html", "/pricing":"index.html", "/pricing.html":"index.html", "/demo":"operating-cycle.html", "/demo.html":"operating-cycle.html", "/operating-cycle":"operating-cycle.html", "/pilot":"pilot.html", "/pilot.html":"pilot.html", "/contact":"contact.html", "/contact.html":"contact.html" };`;
const routeMapPattern = /const routeAssets = \{[^}]*\};/;
if (!routeMapPattern.test(worker)) throw new Error("Expected routeAssets declaration was not found");
worker = worker.replace(routeMapPattern, newRoutes);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " Vishn AI static assets into _worker.js");
