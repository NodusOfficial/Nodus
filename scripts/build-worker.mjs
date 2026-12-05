import { readFile, writeFile } from "node:fs/promises";

const paths = ["index.html", "platform.html", "founder.html", "sales.html", "styles.css", "app.js", "nodus-mark.svg"];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");

const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const marker = "const STATIC_ASSETS = ";
const start = worker.indexOf(marker);
if (start !== 0) throw new Error("STATIC_ASSETS declaration must be the first line");
const end = worker.indexOf(";\n", start);
if (end < 0) throw new Error("STATIC_ASSETS declaration terminator missing");
worker = marker + JSON.stringify(assets) + worker.slice(end);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " NODUS static assets into _worker.js");
