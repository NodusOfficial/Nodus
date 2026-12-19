import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","company.html","solutions.html","operations.html","pricing.html","research.html","sovreth.css","sovreth.js","uno-public.css","uno-public.js","contact.html","access.html","access.css","access.js","founder.html","customer.html","customer-sales.html","customer-sales-import.js","customer-sales-import-loader.js","customer-workspace.css","customer-workspace-ui.js","customers.html","sales.html","workspace.html","workspace.css","workspace.js","supabase-config.js","nodus-theme.css","nodus-theme.js","nodus-expressive.css","nodus-premium.css","nodus-premium.js","micro-work.html","micro-work.js","micro-work.css","experience.css","experience.js","nodus-site.css","nodus-site.js","nodus-redesign.css","nodus-redesign.js","nodus-home.css","nodus-experience.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","nodus-system.css","nodus-system.js","sales-engine.js","agent.html","agent.css","agent.js","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
  "system.html","pipeline-check.html","pipeline-check.js","site.css","site.js","insights/pipeline-hygiene.html",
  "robots.txt","sitemap.xml","llms.txt","platform.html","pilot.html",
  "desktop-download.html",
  "nodus-desk.css","nodus-desk.js",
  "how-it-works.html","product.html","intelligence.html","product-assets.html","docs.html",
];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");
// Use the exact supplied PNG mark everywhere. Do not substitute a recreated SVG or lockup.
const suppliedLogo = `data:image/png;base64,${(await readFile("assets/nodus-logo.png")).toString("base64")}`;
for (const [path, content] of Object.entries(assets)) {
  if (/\.(html|css|js)$/.test(path)) {
    assets[path] = content
      .replaceAll("/assets/nodus-logo.png", suppliedLogo)
      .replaceAll("/assets/nodus-mark.svg", suppliedLogo)
      .replaceAll("/nodus-mark.svg", suppliedLogo)
      .replaceAll("/nodus-lockup.svg", suppliedLogo)
      .replaceAll('type="image/svg+xml"', 'type="image/png"');
  }
}
// Shared finishing layer is intentionally limited to public pages; workspace and auth
// surfaces keep their own interaction and styling contracts.
const publicPages = [
  "research.html","agent.html","architecture.html",
  "assessment.html","system.html","pipeline-check.html","pilot.html","how-it-works.html",
"insights/pipeline-hygiene.html","privacy.html","terms.html"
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
  if (!assets[path].includes("/nodus-expressive.css")) {
    assets[path] = assets[path].replace("</head>", '<link rel="stylesheet" href="/nodus-expressive.css">' + String.fromCharCode(10) + '</head>');
  }
  if (!assets[path].includes("/nodus-theme.js")) {
    assets[path] = assets[path].replace("</body>", '<script defer src="/nodus-theme.js"></script>' + String.fromCharCode(10) + '</body>');
  }
}

// Keep the product website at /; expose the real bounded task runner separately at /work.

// The public live synthetic demonstration is handled by the Worker API route /api/demo/operating-cycle.
const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const guestImport = 'import { handleGuestRenewal } from "./engine/guest-renewal.js";';
const websiteImport = 'import { handleWebsiteIntelligence } from "./engine/website-intelligence.js";';
const websiteRoute = '  if(path==="/api/website/intelligence") return handleWebsiteIntelligence(request, env);';
const commercialImport = 'import { handleCommercialAssurance } from "./engine/commercial-assurance-api.js";';
const commercialRoute = '  if(path==="/api/commercial-assurance") return handleCommercialAssurance(request, env);';

if (!worker.includes(guestImport)) {
  worker = worker.replace('import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";',
    'import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";\n' + guestImport);
}
const guestRoute = '  if(path==="/api/guest/renewal") return handleGuestRenewal(request, env);';
if (!worker.includes(guestRoute)) {
  worker = worker.replace('  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);',
    '  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);\n' + guestRoute);
}
if (!worker.includes(websiteImport)) {
  worker = worker.replace(guestImport, guestImport + "\n" + websiteImport);
}
if (!worker.includes(websiteRoute)) {
  worker = worker.replace(guestRoute, guestRoute + "\n" + websiteRoute);
}
if (!worker.includes(commercialImport)) {
  worker = worker.replace(websiteImport, websiteImport + "\\n" + commercialImport);
}
if (!worker.includes(commercialRoute)) {
  worker = worker.replace(websiteRoute, websiteRoute + "\\n" + commercialRoute);
}
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
const newRoutes = `const routeAssets = { "/billing":"pricing.html", "/billing.html":"pricing.html", "/billing/return":"pricing.html", "/billing/cancel":"pricing.html", "/billing/complete":"pricing.html", "/billing-return.html":"pricing.html", "/billing-cancel.html":"pricing.html", "/billing-complete.html":"pricing.html", "/access":"access.html", "/access.html":"access.html", "/use":"micro-work.html", "/work":"micro-work.html", "/workbench":"micro-work.html", "/research":"intelligence.html", "/research.html":"intelligence.html", "/workspace":"workspace.html", "/workspace.html":"workspace.html", "/feed":"workspace.html", "/opportunities":"workspace.html", "/commitments":"workspace.html", "/risks":"workspace.html", "/clients":"workspace.html", "/projects":"workspace.html", "/tasks":"workspace.html", "/memory":"workspace.html", "/insights":"workspace.html", "/reports":"workspace.html", "/daily-briefings":"workspace.html", "/weekly-reports":"workspace.html", "/settings":"workspace.html", "/assets":"workspace.html", "/operations":"workspace.html", "/intelligence":"workspace.html", "/control":"workspace.html", "/customer":"customer.html", "/customer.html":"customer.html", "/customer-sales":"customer-sales.html", "/customer-sales.html":"customer-sales.html", "/customers":"customers.html", "/customers.html":"customers.html", "/sales":"sales.html", "/sales.html":"sales.html", "/founder":"founder.html", "/founder.html":"founder.html", "/company":"company.html", "/product":"product.html", "/intelligence-system":"intelligence.html", "/product-assets":"product-assets.html", "/operating-model":"operations.html", "/work-products":"product-assets.html", "/docs":"docs.html", "/trust":"trust.html", "/signup":"access.html", "/signup.html":"access.html", "/how-it-works":"operations.html", "/architecture":"intelligence.html", "/system":"operations.html", "/platform":"product.html", "/agent":"intelligence.html", "/engagement":"pricing.html", "/pricing":"pricing.html", "/pricing.html":"pricing.html", "/solutions":"solutions.html", "/demo":"micro-work.html", "/demo.html":"micro-work.html", "/operating-cycle":"operations.html", "/pilot":"solutions.html", "/pilot.html":"solutions.html", "/contact":"contact.html", "/contact.html":"contact.html" };`;
const routeMapPattern = /const routeAssets = \{[^}]*\};/;
if (!routeMapPattern.test(worker)) throw new Error("Expected routeAssets declaration was not found");
worker = worker.replace(routeMapPattern, newRoutes);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
