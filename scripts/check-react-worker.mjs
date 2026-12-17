import { readFile } from "node:fs/promises";

const worker = await readFile("_worker.js", "utf8");
const firstLine = worker.slice(0, worker.indexOf("\n"));

if (!firstLine.startsWith("const STATIC_ASSETS = ") || !firstLine.endsWith(";")) {
  throw new Error("Worker static asset manifest is missing or malformed");
}

const assets = JSON.parse(firstLine.slice("const STATIC_ASSETS = ".length, -1));
const html = assets["index.html"];

if (typeof html !== "string" || !html.includes('data-micro-form') || !html.includes('name="task"') || !html.includes('name="input"')) {
  throw new Error("The generated Worker homepage is not the live public task interface");
}

for (const path of ["micro-work.js", "micro-work.css", "experience.css", "product.html", "trust.html"]) {
  if (typeof assets[path] !== "string" || assets[path].length === 0) {
    throw new Error(`Public workbench asset is missing from Worker manifest: ${path}`);
  }
}

if (html.includes("secure sign-in") || html.includes("client access") || html.includes("NO ACCOUNT · NO CLIENT GATE")) {
  throw new Error("The public homepage contains a private access or login message");
}

console.log("Verified the live public workbench homepage and its JS, CSS and supporting pages in the Worker manifest.");
