import { readFile, writeFile } from "node:fs/promises";

const paths = ["index.html", "styles.css", "app.js", "nodus-mark.svg", "sales.html"];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");

const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const marker = "const STATIC_ASSETS = ";
const start = worker.indexOf(marker);
const end = worker.indexOf("\nconst json=", start);
if (start < 0 || end < 0) throw new Error("Could not locate STATIC_ASSETS declaration in _worker.js");
worker = marker + JSON.stringify(assets) + ";" + worker.slice(end);
await writeFile(workerPath, worker);
console.log("Embedded current NODUS static assets into _worker.js");
