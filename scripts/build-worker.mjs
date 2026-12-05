import { readFile, writeFile } from "node:fs/promises";

const paths = ["index.html", "platform.html", "founder.html", "sales.html", "styles.css", "app.js", "nodus-mark.svg"];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");

const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const placeholder = "const STATIC_ASSETS = {};";
if (!worker.includes(placeholder)) throw new Error("Static asset placeholder missing from _worker.js");
worker = worker.replace(placeholder, "const STATIC_ASSETS = " + JSON.stringify(assets) + ";");
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
