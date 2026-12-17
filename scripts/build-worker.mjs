import { readFile, writeFile } from "node:fs/promises";

const paths = [
  "index.html","sovreth-site.css","sovreth-site.js","sovreth-app.css","nodus-redesign.css","nodus-redesign.js","nodus-home.css","nodus-experience.css","nodus-home.js","nodus-spicrawl.css","nodus-reference.css","nodus-motion.css","nodus-motion.js","nodus-reference.js","nodus-system.css","nodus-system.js","sales-engine.js","agent.html","architecture.html","assessment.html","trust.html","privacy.html","terms.html",
  "system.html","pipeline-check.html","pipeline-check.js","site.css","site.js","insights/pipeline-hygiene.html",
  "contact.html","robots.txt","sitemap.xml","llms.txt","platform.html","pilot.html","founder.html","sales.html",
  "customers.html","billing.html","billing-return.html","billing-cancel.html","desktop-download.html",
  "assets/nodus-mark.svg","nodus-mark.svg","nodus-lockup.svg","sovreth-mark.svg","customer.html","customer-sales.html",
  "customer-sales-import.js","customer-sales-template.csv","customer-workspace.css","customer-workspace-ui.js","nodus-desk.css","nodus-desk.js",
  "access.html","access.js","workspace.html","workspace.js","workspace.css","supabase-config.js","billing-complete.html","billing-complete.js","how-it-works.html","pricing.html","product.html","intelligence.html","product-assets.html","docs.html","signup.html"
];
const assets = {};
for (const path of paths) assets[path] = await readFile(path, "utf8");
const nodusLogo = (await readFile("assets/nodus-logo.png.b64", "utf8")).replace(/\s+/g, "");
const logoDataUri = "data:image/webp;base64," + nodusLogo;
for (const [path, content] of Object.entries(assets)) {
  if (path.endsWith(".html")) assets[path] = content.replaceAll("/assets/nodus-logo.png", logoDataUri);
}

function addBodyClass(html, className) {
  return html.replace(/<body([^>]*)>/i, (_match, attrs) => {
    const existing = attrs.match(/\sclass=(["'])(.*?)\1/i);
    if (existing) {
      const classes = existing[2].split(/\s+/);
      if (classes.includes(className)) return "<body" + attrs + ">";
      return "<body" + attrs.replace(existing[0], ' class="' + existing[2] + " " + className + '"') + ">";
    }
    return "<body" + attrs + ' class="' + className + '">';
  });
}
const publicPages = ["product.html","intelligence.html","product-assets.html","docs.html","pricing.html","trust.html","contact.html","how-it-works.html","architecture.html","assessment.html","system.html","pilot.html","privacy.html","terms.html","signup.html","access.html","agent.html","pipeline-check.html","insights/pipeline-hygiene.html","desktop-download.html"];
for (const path of publicPages) {
  let html = assets[path];
  if (!html) continue;
  html = addBodyClass(html, "sovreth-public");
  if (!html.includes("/sovreth-site.css")) html = html.replace("</head>", '<link rel="stylesheet" href="/sovreth-site.css"><script defer src="/sovreth-site.js"></script></head>');
  html = html.replace(/<link rel="icon" href="[^"]*"/i, '<link rel="icon" href="/sovreth-mark.svg"');
  html = html.replace(/<title>([^<]*)<\/title>/i, (_m, title) => "<title>" + title.replaceAll("NODUS", "SOVRETH") + "</title>");
  html = html.replace(/<span>NODUS<\/span>/g, "<span>SOVRETH</span>");
  html = html.replace(/<span class="brand-word">NODUS<\/span>/g, '<span class="brand-word">SOVRETH</span>');
  html = html.replace(/class="brand-word">N<span>O<\/span>DUS<\/span>/g, 'class="brand-word">SOVRETH</span>');
  html = html.replaceAll("/nodus-mark.svg", "/sovreth-mark.svg").replaceAll('href="/customer.html"', 'href="/access"');
  assets[path] = html;
}
let workspace = assets["workspace.html"];
workspace = addBodyClass(workspace, "sovreth-app");
if (!workspace.includes("/sovreth-app.css")) workspace = workspace.replace("</head>", '<link rel="stylesheet" href="/sovreth-app.css"></head>');
workspace = workspace.replace(/<title>[^<]*<\/title>/i, "<title>Sovreth — Intelligence workspace</title>");
workspace = workspace.replaceAll("NODUS", "SOVRETH");
assets["workspace.html"] = workspace;
for (const [path, content] of Object.entries(assets)) {
  if (!path.endsWith(".html")) continue;
  let html = content;
  html = html.replace(/<title>([^<]*)<\/title>/i, (_m, title) => "<title>" + title.replaceAll("NODUS", "SOVRETH") + "</title>");
  html = html.replace(/<(h1|h2|h3|h4|p|button|small|span|a|label|strong|em|li|div)([^>]*)>([^<]*)<\/\1>/gi, (_m, tag, attrs, text) => "<" + tag + attrs + ">" + text.replaceAll("NODUS", "SOVRETH") + "</" + tag + ">");
  html = html.replace(/<meta[^>]*>/gi, tag => tag.replace(/content="([^"]*)"/i, (_m, value) => 'content="' + value.replaceAll("NODUS", "SOVRETH") + '"'));
  html = html.replace(/class="brand-word">N<span>O<\/span>DUS<\/span>/g, 'class="brand-word">SOVRETH</span>');
  html = html.replaceAll('alt="NODUS"', 'alt="SOVRETH"');
  html = html.replaceAll(logoDataUri, "/sovreth-mark.svg").replaceAll("/nodus-mark.svg", "/sovreth-mark.svg");
  assets[path] = html;
}

const workerPath = "_worker.js";
let worker = await readFile(workerPath, "utf8");
const marker = "const STATIC_ASSETS = ";
if (!worker.startsWith(marker)) throw new Error("STATIC_ASSETS declaration must be the first line");
const firstLineEnd = worker.indexOf("\n");
if (firstLineEnd < 0) throw new Error("STATIC_ASSETS declaration must occupy one line");
worker = marker + JSON.stringify(assets) + ";\n" + worker.slice(firstLineEnd + 1);
const newRoutes = 'const routeAssets = { "/billing/return":"billing-return.html", "/billing/cancel":"billing-cancel.html", "/access":"access.html", "/feed":"workspace.html", "/opportunities":"workspace.html", "/commitments":"workspace.html", "/risks":"workspace.html", "/clients":"workspace.html", "/projects":"workspace.html", "/tasks":"workspace.html", "/memory":"workspace.html", "/insights":"workspace.html", "/reports":"workspace.html", "/daily-briefings":"workspace.html", "/weekly-reports":"workspace.html", "/settings":"workspace.html", "/assets":"workspace.html", "/intelligence":"workspace.html", "/workspace":"workspace.html", "/product":"product.html", "/intelligence-system":"intelligence.html", "/product-assets":"product-assets.html", "/docs":"docs.html", "/signup":"signup.html", "/billing/complete":"billing-complete.html", "/how-it-works":"how-it-works.html", "/pricing":"pricing.html", "/contact":"contact.html", "/trust":"trust.html", "/privacy":"privacy.html", "/terms":"terms.html", "/agent":"agent.html", "/pipeline-check":"pipeline-check.html", "/assessment":"assessment.html", "/desktop-download":"desktop-download.html", "/insights/pipeline-hygiene":"insights/pipeline-hygiene.html", "/platform":"product.html" };';
const routeMapPattern = /const routeAssets = \{[^}]*\};/;
if (!routeMapPattern.test(worker)) throw new Error("Expected routeAssets declaration was not found");
worker = worker.replace(routeMapPattern, newRoutes);
await writeFile(workerPath, worker);
console.log("Embedded " + paths.length + " static assets into the Cloudflare Pages Worker");
