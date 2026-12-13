import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","nodus-home.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","operating-cycle.html","operating-cycle.js","sales-engine.js","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
  "system.html","pipeline-check.html","pipeline-check.js","site.css","site.js","insights/pipeline-hygiene.html",
  "contact.html","robots.txt","sitemap.xml","llms.txt","platform.html","pilot.html","founder.html","sales.html",
  "customers.html","billing.html","billing-return.html","billing-cancel.html","desktop-download.html",
  "assets/nodus-mark.svg","nodus-mark.svg","nodus-lockup.svg","customer.html","customer-sales.html",
  "customer-sales-import.js","customer-sales-template.csv","customer-workspace.css"
];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");
// Embed the supplied NODUS PNG in the Worker bundle so the mark survives advanced-mode routing.
const nodusLogo = (await readFile("assets/nodus-logo.png.b64", "utf8")).replace(/\s+/g, "");
assets["index.html"] = assets["index.html"].replaceAll("/assets/nodus-logo.png", "data:image/webp;base64," + nodusLogo);

const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
