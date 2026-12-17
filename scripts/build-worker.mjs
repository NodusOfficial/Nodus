import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","micro-work.html","micro-work.js","micro-work.css","experience.css","experience.js","nodus-site.css","nodus-site.js","nodus-redesign.css","nodus-redesign.js","nodus-home.css","nodus-experience.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","nodus-system.css","nodus-system.js","sales-engine.js","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
  "system.html","pipeline-check.html","pipeline-check.js","site.css","site.js","insights/pipeline-hygiene.html",
  "contact.html","robots.txt","sitemap.xml","llms.txt","platform.html","pilot.html","founder.html","sales.html",
  "customers.html","billing.html","billing-return.html","billing-cancel.html","desktop-download.html",
  "assets/nodus-mark.svg","nodus-mark.svg","nodus-lockup.svg","customer.html","customer-sales.html",
  "customer-sales-import.js","customer-sales-template.csv","customer-workspace.css","customer-workspace-ui.js","nodus-desk.css","nodus-desk.js",
  "access.html","access.js","workspace.html","workspace.js","workspace.css","supabase-config.js","billing-complete.html","billing-complete.js","how-it-works.html","operating-cycle.html","operating-cycle.js","pricing.html","product.html","intelligence.html","product-assets.html","docs.html","signup.html"
];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");
// The supplied logo is WebP data stored in a base64 sidecar. Inline it in every HTML
// asset so advanced-mode routing never depends on an unlisted binary static asset.
const nodusLogo = (await readFile("assets/nodus-logo.png.b64", "utf8")).replace(/\s+/g, "");
const logoDataUri = "data:image/webp;base64," + nodusLogo;
for (const [path, content] of Object.entries(assets)) {
  if (path.endsWith(".html")) assets[path] = content.replaceAll("/assets/nodus-logo.png", logoDataUri);
}

// The public live synthetic demonstration is handled by the Worker API route /api/demo/operating-cycle.
const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const guestImport = 'import { handleGuestRenewal } from "./engine/guest-renewal.js";';
if (!worker.includes(guestImport)) {
  worker = worker.replace('import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";',
    'import { validateRevenueOutcome } from "./engine/revenue-outcomes.js";\n' + guestImport);
}
const guestRoute = '  if(path==="/api/guest/renewal") return handleGuestRenewal(request, env);';
if (!worker.includes(guestRoute)) {
  worker = worker.replace('  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);',
    '  if(path==="/api/briefings/analyse") return handleBriefingAnalysis(request, env);\n' + guestRoute);
}
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
const newRoutes = 'const routeAssets = { "/billing/return":"billing-return.html", "/billing/cancel":"billing-cancel.html", "/access":"micro-work.html", "/work":"micro-work.html", "/workspace":"micro-work.html", "/feed":"micro-work.html", "/opportunities":"micro-work.html", "/commitments":"micro-work.html", "/risks":"micro-work.html", "/clients":"micro-work.html", "/projects":"micro-work.html", "/tasks":"micro-work.html", "/memory":"micro-work.html", "/insights":"micro-work.html", "/reports":"micro-work.html", "/daily-briefings":"micro-work.html", "/weekly-reports":"micro-work.html", "/settings":"micro-work.html", "/assets":"micro-work.html", "/intelligence":"micro-work.html", "/customer.html":"micro-work.html", "/customer-sales.html":"micro-work.html", "/feed":"workspace.html", "/opportunities":"workspace.html", "/commitments":"workspace.html", "/risks":"workspace.html", "/clients":"workspace.html", "/projects":"workspace.html", "/tasks":"workspace.html", "/memory":"workspace.html", "/insights":"workspace.html", "/reports":"workspace.html", "/daily-briefings":"workspace.html", "/weekly-reports":"workspace.html", "/settings":"workspace.html", "/assets":"workspace.html", "/intelligence":"workspace.html", "/workspace":"workspace.html", "/product":"product.html", "/intelligence-system":"intelligence.html", "/product-assets":"product-assets.html", "/work-products":"product-assets.html", "/docs":"docs.html", "/trust":"trust.html", "/signup":"contact.html", "/billing/complete":"billing-complete.html", "/how-it-works":"product.html", "/architecture":"product.html", "/system":"product.html", "/platform":"product.html", "/agent":"intelligence.html", "/engagement":"pricing.html", "/pricing":"pricing.html", "/demo":"index.html", "/contact":"contact.html" };';
const routeMapPattern = /const routeAssets = \{[^}]*\};/;
if (!routeMapPattern.test(worker)) throw new Error("Expected routeAssets declaration was not found");
worker = worker.replace(routeMapPattern, newRoutes);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
