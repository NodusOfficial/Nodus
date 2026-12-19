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
for (const [path, asset] of Object.entries({"/founder":"founder.html","/pilot":"pilot.html","/customer.html":"customer.html","/customer-sales":"customer-sales.html","/customer-sales.html":"customer-sales.html","/customers.html":"customers.html","/sales.html":"sales.html","/billing.html":"index.html"})) {
  if (routes[path] !== asset) throw new Error("Incorrect Worker route " + path + ": " + String(routes[path]));
}
if (typeof assets["micro-work.html"] !== "string" || !assets["micro-work.html"].includes("vishn-expressive.css")) throw new Error("Material 3 Expressive is missing from the public workbench");
const html = assets["index.html"];
if (typeof assets["founder.html"] !== "string" || !worker.includes('"/founder":"founder.html"')) {
  throw new Error("Protected founder console is not published at /founder");
}
if (typeof assets["customer-sales-import-loader.js"] !== "string" || !assets["customer-sales.html"].includes("customer-sales-import-loader.js")) {
  throw new Error("Customer sales CSV parser loader is not published");
}
if (typeof assets["pilot.html"] !== "string" || !worker.includes('"/pilot":"pilot.html"')) {
  throw new Error("Vishn AI pilot offer is not published at /pilot");
}
for (const asset of ["customer-workspace.css","customer-workspace-ui.js","customer-sales-import.js"]) {
  if (typeof assets[asset] !== "string") throw new Error("Missing customer sales dependency: " + asset);
}
for (const [asset, route] of [["customer.html", '"/customer.html":"customer.html"'], ["customer-sales.html", '"/customer-sales.html":"customer-sales.html"'], ["customers.html", '"/customers.html":"customers.html"'], ["sales.html", '"/sales.html":"sales.html"']]) {
  if (typeof assets[asset] !== "string" || !worker.includes(route)) throw new Error("Missing customer/founder asset route: " + asset);
}

if (typeof html !== "string") throw new Error("Worker homepage is missing");

if (html.includes("<title>Vishn AI — Revenue pipeline integrity") && html.includes('id="work-form"')) {
  for (const path of ["uno-public.css", "uno-public.js"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Vishn AI Uno homepage asset is missing from Worker manifest: ${path}`);
    }
  }
  if (!assets["uno-public.js"].includes('fetch("/api/guest/renewal"') || !html.includes('name="task"') || !html.includes('name="input"') || !html.includes('name="context"')) {
    throw new Error("Vishn AI homepage composer is not connected to the guest operational asset endpoint");
  }
  if (/ILLUSTRATIVE VIEW|NOT A LIVE WORKSPACE|Vishn AI/i.test(html)) {
    throw new Error("Vishn AI homepage contains stale brand or synthetic workspace claims");
  }
  console.log("Verified Vishn AI homepage, guest asset composer and CSS / JS assets in the Worker manifest.");
} else if (html.includes("<title>Vishn AI — Business Operations Intelligence</title>")) {
  for (const path of ["sovreth.css", "sovreth.js", "research.html", "assurance.html", "assurance.css", "assurance.js", "engine/commercial-assurance.js"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Vishn AI public-site asset is missing from Worker manifest: ${path}`);
    }
  }
  if (!html.includes('id="assurance-core"') || !html.includes('id="assurance-run"') || !html.includes("/api/public/assurance-demo")) {
    throw new Error("Vishn AI homepage is missing the model-independent assurance demonstration");
  }
  if (!worker.includes('"/assurance":"assurance.html"')) throw new Error("Commercial assurance workbench route is missing");
  if (!worker.includes("/api/public/assurance-demo")) {
    throw new Error("Model-independent assurance demo endpoint is missing from the Worker");
  }
  console.log("Verified Vishn AI homepage, research page and model-independent assurance demonstration.");
} else if (html.includes("<title>Vishn AI — Business Intelligence &amp; Execution</title>") || html.includes("<title>Vishn AI — Business Intelligence & Execution</title>") || html.includes("<title>Vishn AI — Business intelligence, grounded in evidence</title>")) {
  for (const path of ["vishn.css", "vishn.js"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Vishn AI website asset is missing from Worker manifest: ${path}`);
    }
  }
  if (/data-micro-form|name="task"/i.test(html)) {
    throw new Error("The product homepage must not masquerade as the live workbench.");
  }
  console.log("Verified the Vishn AI product homepage and its CSS / JS assets in the Worker manifest.");
} else if (html.includes('data-micro-form')) {
  if (!html.includes('name="task"') || !html.includes('name="input"')) {
    throw new Error("Public workbench is missing its task controls");
  }
  for (const path of ["micro-work.js", "micro-work.css", "experience.css", "product.html", "trust.html"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Public workbench asset is missing from Worker manifest: ${path}`);
    }
  }
  if (/secure sign-in|client access|NO ACCOUNT · NO CLIENT GATE/i.test(html)) {
    throw new Error("Public workbench contains a private access or login message");
  }
  console.log("Verified the live public workbench homepage and its assets in the Worker manifest.");
} else if (html.includes('id="root"')) {
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)].map((match) => match[1]);
  const styles = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]);
  if (scripts.length === 0 || styles.length === 0) throw new Error("React homepage is missing its built JS or CSS bundle");
  for (const path of [...scripts, ...styles]) {
    const key = path.replace(/^\//, "");
    if (typeof assets[key] !== "string" || assets[key].length === 0) throw new Error(`React bundle is missing from Worker manifest: ${key}`);
  }
  console.log(`Verified legacy React homepage and ${scripts.length} JS / ${styles.length} CSS bundle(s) in Worker manifest.`);
} else {
  throw new Error("Worker homepage is neither the public task interface nor a valid legacy React entry");
}
