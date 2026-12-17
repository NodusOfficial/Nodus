import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","access.html","access.css","access.js","workspace.html","workspace.css","workspace.js","supabase-config.js","nodus-theme.css","nodus-theme.js","nodus-premium.css","nodus-premium.js","micro-work.html","micro-work.js","micro-work.css","experience.css","experience.js","nodus-site.css","nodus-site.js","nodus-redesign.css","nodus-redesign.js","nodus-home.css","nodus-experience.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","nodus-system.css","nodus-system.js","sales-engine.js","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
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
assets["index.html"] = assets["micro-work.html"];

// The public live synthetic demonstration is handled by the Worker API route /api/demo/operating-cycle.
const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const guestImport = 'import { handleGuestRenewal } from "./engine/guest-renewal.js";';
const aurelisImport = 'import { handleAurelisControl } from "./functions/api/aurelis-control.js";';
if (!worker.includes(guestImport)) {
  worker = worker.replace('import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";',
    'import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";\n' + guestImport);
}
if (!worker.includes(aurelisImport)) worker = worker.replace(guestImport, guestImport + "\n" + aurelisImport);
const guestRoute = '  if(path==="/api/guest/renewal") return handleGuestRenewal(request, env);';
const aurelisRoute = '  if(path.startsWith("/api/aurelis/control")) return handleAurelisControl({request,db,customerSession});';
if (!worker.includes(guestRoute)) {
  worker = worker.replace('  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);',
    '  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);\n' + guestRoute);
}
if (!worker.includes(aurelisRoute)) worker = worker.replace(guestRoute, guestRoute + "\n" + aurelisRoute);
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
const newRoutes = 'const routeAssets = { "/billing":"index.html", "/billing.html":"index.html", "/billing/return":"index.html", "/billing/cancel":"index.html", "/billing/complete":"index.html", "/billing-return.html":"index.html", "/billing-cancel.html":"index.html", "/billing-complete.html":"index.html", "/access":"access.html", "/access.html":"access.html", "/work":"index.html", "/workspace":"workspace.html", "/workspace.html":"workspace.html", "/feed":"workspace.html", "/opportunities":"workspace.html", "/commitments":"workspace.html", "/risks":"workspace.html", "/clients":"workspace.html", "/projects":"workspace.html", "/tasks":"workspace.html", "/memory":"workspace.html", "/insights":"workspace.html", "/reports":"workspace.html", "/daily-briefings":"workspace.html", "/weekly-reports":"workspace.html", "/settings":"workspace.html", "/assets":"workspace.html", "/intelligence":"workspace.html", "/customer.html":"workspace.html", "/customer-sales.html":"workspace.html", "/customers.html":"workspace.html", "/founder.html":"workspace.html", "/sales.html":"workspace.html", "/product":"product.html", "/intelligence-system":"intelligence.html", "/product-assets":"product-assets.html", "/work-products":"product-assets.html", "/docs":"docs.html", "/trust":"trust.html", "/signup":"access.html", "/signup.html":"access.html", "/how-it-works":"product.html", "/architecture":"product.html", "/system":"product.html", "/platform":"product.html", "/agent":"intelligence.html", "/engagement":"index.html", "/pricing":"index.html", "/pricing.html":"index.html", "/demo":"index.html", "/demo.html":"index.html", "/contact":"index.html", "/contact.html":"index.html" };';
const routeMapPattern = /const routeAssets = \{[^}]*\};/;
if (!routeMapPattern.test(worker)) throw new Error("Expected routeAssets declaration was not found");
worker = worker.replace(routeMapPattern, newRoutes);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
