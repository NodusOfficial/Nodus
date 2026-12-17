import { readFile } from "node:fs/promises";

const worker = await readFile("_worker.js", "utf8");
const firstLine = worker.slice(0, worker.indexOf("\n"));

if (!firstLine.startsWith("const STATIC_ASSETS = ") || !firstLine.endsWith(";")) {
  throw new Error("Worker static asset manifest is missing or malformed");
}

const assets = JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length, -1));
const html = assets["index.html"];

if (typeof html !== "string" || !html.includes('id="root"')) {
  throw new Error("Generated Worker homepage is not the React entry document");
}

const scripts = [...html.matchAll(/<script[^>]+src="([^"]+\\.js)"/g)].map((match) => match[1]);
const styles = [...html.matchAll(/<link[^>]+href="([^"]+\\.css)"/g)].map((match) => match[1]);

if (scripts.length === 0 || styles.length === 0) {
  throw new Error("React homepage is missing its built JavaScript or CSS bundle");
}

for (const path of [...scripts, ...styles]) {
  const key = path.replace(/^\\//, "");
  if (typeof assets[key] !== "string" || assets[key].length === 0) {
    throw new Error(`React bundle is missing from Worker manifest: ${key}`);
  }
}

console.log(`Verified React homepage and ${scripts.length} JS / ${styles.length} CSS bundle(s) in Worker manifest.`);
