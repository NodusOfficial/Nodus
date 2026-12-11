import { readFile, writeFile } from "node:fs/promises";

const paths = ["index.html", "system.html", "pipeline-check.html", "pipeline-check.js", "site.css", "site.js", "insights/pipeline-hygiene.html", "contact.html", "robots.txt", "sitemap.xml", "llms.txt", "platform.html", "assessment.html", "pilot.html", "agent.html", "founder.html", "sales.html", "architecture.html", "trust.html", "enterprise.css", "core.css", "experience.css", "experience.js", "brand.css", "styles.css", "app.js", "assets/nodus-mark.svg", "nodus-mark.svg", "nodus-lockup.svg", "privacy.html", "terms.html", "customer.html", "customer-sales.html", "customer-sales-import.js", "customer-sales-template.csv", "customers.html", "billing.html", "billing-return.html", "billing-cancel.html", "desktop-download.html", "customer-workspace.css"];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");

const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
