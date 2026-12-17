import { readFile } from "node:fs/promises";

const worker = await readFile("_worker.js", "utf8");
const firstLine = worker.slice(0, worker.indexOf("\n"));

if (!firstLine.startsWith("const STATIC_ASSETS = ") || !firstLine.endsWith(";")) {
  throw new Error("Worker static asset manifest is missing or malformed");
}

const assets = JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length, -1));
const html = assets["index.html"];

if (typeof html !== "string") throw new Error("Worker homepage is missing");

if (html.includes('id="uno-input"')) {
  if (!html.includes("NODUS Model UNO") || !html.includes("COMMITMENT LEDGER")) {
    throw new Error("Model UNO homepage is missing its operating interface");
  }
  for (const path of ["model-uno.js", "model-uno.css", "assets/nodus-mark.svg"]) {
    if (typeof assets[path] !== "string" || assets[path].length === 0) {
      throw new Error(`Model UNO asset is missing from Worker manifest: ${path}`);
    }
  }
  if (!worker.includes("/api/model-uno/analyse") || !worker.includes("This model-backed endpoint has been retired")) {
    throw new Error("Worker is missing the independent Model UNO API or still exposes the old public model route");
  }
  console.log("Verified the independent Model UNO homepage, assets and API in the Worker manifest.");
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
