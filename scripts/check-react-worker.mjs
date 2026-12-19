import { readFile } from "node:fs/promises";

const worker = await readFile("_worker.js", "utf8");
const firstLine = worker.slice(0, worker.indexOf("\n"));
if (!firstLine.startsWith("const STATIC_ASSETS = ") || !firstLine.endsWith(";")) {
  throw new Error("Worker static asset manifest is missing or malformed");
}
const assets = JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length, -1));
const routeStart = worker.indexOf("const routeAssets = ");
const routeEnd = routeStart < 0 ? -1 : worker.indexOf("};", routeStart);
if (routeStart < 0 || routeEnd < 0) throw new Error("Worker route map is missing");
const routeSource = worker.slice(routeStart + "const routeAssets = ".length, routeEnd + 1);
const routes = JSON.parse(routeSource);

for (const [path, asset] of Object.entries({
  "/use":"micro-work.html",
  "/work":"micro-work.html",
  "/product":"product.html",
  "/intelligence":"workspace.html",
  "/assets":"workspace.html",
  "/operations":"workspace.html",
  "/intelligence-system":"intelligence.html",
  "/product-assets":"product-assets.html",
  "/operating-model":"operations.html",
  "/solutions":"solutions.html",
  "/company":"company.html",
  "/pricing":"pricing.html",
  "/docs":"docs.html",
  "/trust":"trust.html",
  "/founder":"founder.html",
  "/pilot":"solutions.html",
  "/customer.html":"customer.html",
  "/customer-sales":"customer-sales.html",
  "/customer-sales.html":"customer-sales.html",
  "/customers.html":"customers.html",
  "/sales.html":"sales.html",
  "/billing.html":"pricing.html"
})) {
  if (routes[path] !== asset) throw new Error("Incorrect Worker route " + path + ": " + String(routes[path]));
}

const homepage = assets["index.html"];
const workbench = assets["micro-work.html"];
const workScript = assets["micro-work.js"];
const workStyle = assets["micro-work.css"];
if (typeof homepage !== "string" || typeof workbench !== "string") throw new Error("NODUS public pages are missing");
if (typeof workScript !== "string" || typeof workStyle !== "string") throw new Error("Guest workbench assets are missing");
if (!homepage.includes("<title>NODUS — Website intelligence built on evidence</title>")) {
  throw new Error("NODUS homepage metadata is missing");
}
if (!homepage.includes('data-micro-form') || !homepage.includes('name="objective"') || !homepage.includes('name="website_url"')) {
  throw new Error("The homepage does not provide the real guest operational composer");
}
if (!homepage.includes('href="/micro-work.css"') || !homepage.includes('src="/micro-work.js"')) {
  throw new Error("The homepage is not wired to the guest workbench assets");
}
if (!workbench.includes('data-refine-form') || !workbench.includes('data-micro-result')) {
  throw new Error("The full workbench is missing asset inspection or correction controls");
}
if (!workScript.includes('request("/api/guest/renewal"') || !workScript.includes('request("/api/website/intelligence"') || !workScript.includes('data-refresh-website') || !workScript.includes('method:"PATCH"') || !workScript.includes('method:"DELETE"') || !workScript.includes("data-operation-decision") || !workScript.includes("sessionStorage")) {
  throw new Error("The public composer is not connected to persistent guest asset creation, updates and session restoration");
}
if (!workbench.includes("Cloudflare Workers AI") || !workbench.includes("not a NODUS-trained foundation model")) {
  throw new Error("The workbench is missing its model disclosure");
}
if (/secure sign-in|client access|password recovery/i.test(homepage)) {
  throw new Error("The public homepage contains a login-first experience");
}
for (const [asset, phrase] of [
  ["founder.html",'Founder access token'],
  ["pilot.html",'10-BUSINESS-DAY ENGAGEMENT'],
  ["customer.html",'Activate your private workspace'],
  ["customer-sales.html",'customer-sales-import-loader.js'],
  ["customers.html",'NODUS · Customer operations'],
  ["sales.html",'NODUS — Sales desk']
]) {
  if (typeof assets[asset] !== "string" || !assets[asset].includes(phrase)) {
    throw new Error("Missing protected/internal product asset or content: " + asset);
  }
}
for (const asset of ["customer-workspace.css","customer-workspace-ui.js","customer-sales-import.js","research.html","trust.html","company.html","solutions.html","operations.html","pricing.html"]) {
  if (typeof assets[asset] !== "string" || assets[asset].length === 0) {
    throw new Error("Missing Worker dependency: " + asset);
  }
}
if (!worker.includes('handleWebsiteIntelligence') || !worker.includes('/api/website/intelligence')) throw new Error("The real website intelligence endpoint is not included in the Worker.");
if (!worker.includes('handleCommercialAssurance') || !worker.includes('/api/commercial-assurance')) throw new Error("The independent commercial assurance endpoint is not included in the Worker.");
console.log("Verified the website investigation composer, persisted guest asset workbench, website refresh, model disclosure and protected application assets.");
