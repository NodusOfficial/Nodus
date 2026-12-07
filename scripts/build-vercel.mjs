import { cp, mkdir, rm } from "node:fs/promises";

const assets = [
  "index.html",
  "platform.html",
  "agent.html",
  "founder.html",
  "sales.html",
  "architecture.html",
  "trust.html",
  "enterprise.css",
  "neural.css",
  "neural-ui.js",
  "styles.css",
  "app.js",
  "nodus-mark.svg",
  "privacy.html",
  "terms.html",
  "customer.html",
  "customer-sales.html",
  "customers.html",
  "billing.html",
  "billing-return.html",
  "billing-cancel.html"
];

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

for (const asset of assets) {
  await cp(asset, `dist/${asset}`);
}

console.log(`Prepared ${assets.length} NODUS frontend assets for Vercel`);
