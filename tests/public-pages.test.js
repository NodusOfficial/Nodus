import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=path=>readFile(resolve(root,path),"utf8");

test("the NODUS homepage provides a live bounded intelligence entry",async()=>{
 const page=await read("index.html");
 const work=await read("micro-work.html");
 const build=await read("scripts/build-worker.mjs");
 const js=await read("micro-work.js");
 const homeJs=await read("micro-work.js");
 const founder=await read("founder.html");
 const pilot=await read("pilot.html");
 const customer=await read("customer.html");
 const customerSales=await read("customer-sales.html");
 const customerImport=await read("customer-sales-import.js");
 const customerImportLoader=await read("customer-sales-import-loader.js");
 assert.doesNotMatch(build,/assets\["index\.html"\] = assets\["micro-work\.html"\]/);
 assert.match(page,/<title>NODUS — Website intelligence built on evidence/);
 assert.match(page,/NODUS \/ WEBSITE INTELLIGENCE/);
 assert.match(page,/source-linked investigation/);
 assert.match(page,/Not an AI summary/);
 assert.match(page,/THE INVESTIGATION/);
 assert.ok(page.includes("Independence<br>must be earned"));
 assert.ok(page.includes('href="#investigate"'));
 assert.doesNotMatch(page,/mailto:/);
 assert.ok(page.includes('href="#investigate"'));
 assert.match(homeJs,/sessionStorage/);
 assert.match(build,/sovreth.css/);
 assert.match(build,/sovreth.js/);
 assert.match(founder,/Founder access token/);
 assert.match(founder,/api\/sales\/leads/);
 assert.match(pilot,/10-BUSINESS-DAY ENGAGEMENT/);
 assert.match(pilot,/no self-serve checkout/i);
 assert.match(customer,/api\/customer\/accept-invite/);
 assert.match(customer,/api\/customer\/login/);
 assert.match(customerSales,/type="module"/);
 assert.match(customerSales,/customer-sales-import-loader\.js/);
 assert.match(customerImportLoader,/import \{ parseSalesLeadCsv \} from "\/customer-sales-import\.js"/);
 assert.match(customerImportLoader,/window\.parseSalesLeadCsv/);
 assert.match(customerSales,/api\/customer\/sales\/agent\/operate/);
 assert.match(customerImport,/export function parseSalesLeadCsv/);
 assert.match(build,/toString\("base64"\)/);
 assert.match(build,/research.html/);
 assert.match(build,/sovreth.css/);
 assert.match(build,/sovreth.js/);
 assert.match(build,/replaceAll\("\/assets\/nodus-mark\.svg", suppliedLogo\)/);
 assert.doesNotMatch(build,/"assets\/nodus-mark\.svg","nodus-mark\.svg","nodus-lockup\.svg"/);
 assert.match(build,/"\/work":"micro-work.html"/);
 assert.match(work,/<title>NODUS — Intelligence workspace/);
 assert.match(work,/NODUS \/ WEBSITE INTELLIGENCE/);
 assert.match(work,/Investigate a website/);
 assert.match(work,/operational asset/);
 assert.match(work,/name="asset_type"/);
 assert.match(work,/name="objective"/);
 assert.match(js,/request\("\/api\/guest\/renewal"/);
 assert.match(work,/Cloudflare Workers AI/);
 assert.match(work,/Cloudflare Workers AI/);
 assert.match(js,/WORK NOT COMPLETED/);
 assert.ok(page.includes("Independence<br>must be earned"));
 assert.match(work,/not a NODUS-trained foundation model/);
 assert.doesNotMatch(page,/secure sign-in|password recovery/i);
});

test("the contact page submits to the real lead endpoint",async()=>{
 const page=await read("contact.html");
 const script=await read("nodus-site.js");
 const build=await read("scripts/build-worker.mjs");
 assert.ok(page.includes("<title>NODUS — Business enquiry</title>"));
 assert.match(page,/id="lead-form"/);
 assert.match(page,/name="email"/);
 assert.match(page,/name="company"/);
 assert.match(page,/name="need"/);
 assert.match(page,/id="form-status"/);
 assert.match(script,/fetch\("\/api\/leads"/);
 assert.match(build,/"\/contact":"contact.html"/);
 assert.match(build,/"founder.html"/);
 assert.match(build,/"\/founder":"founder.html"/);
 assert.match(build,/"contact.html"/);
});

test("the public workbench explains its actual operating boundary",async()=>{
 const page=await read("micro-work.html");
 assert.match(page,/operational asset/i);
 assert.match(page,/reported evidence/i);
 assert.match(page,/does not provide persistent business memory/i);
 assert.match(page,/continuous monitoring/i);
 assert.match(page,/business-system integrations/i);
 assert.match(page,/External actions cannot be executed/i);
});

test("public and authenticated routes are separated without redirecting business work to the homepage",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const route of ['"/access":"access.html"','"/work":"micro-work.html"','"/founder":"founder.html"','"/workspace":"workspace.html"','"/feed":"workspace.html"','"/daily-briefings":"workspace.html"','"/weekly-reports":"workspace.html"'])assert.ok(build.includes(route),"missing route "+route);
 const redirects=await read("_redirects");
 assert.doesNotMatch(redirects,/^\/(access|access\.html|workspace|workspace\.html|feed|daily-briefings|weekly-reports)\s+\/\s+302/m);
});

test("public intelligence creates and revises an isolated guest asset",async()=>{
 const worker=await read("_worker.js");
 const js=await read("micro-work.js");
 assert.match(worker,/path==="\/api\/guest\/renewal"/);
 assert.match(js,/request\("\/api\/guest\/renewal"/);
 assert.match(js,/sessionStorage/);
 assert.match(js,/method:"PATCH"/);
 assert.match(js,/WORK NOT COMPLETED/);
 assert.match(js,/No successful asset update is being claimed/);
});

test("the public asset manifest keeps only the pages needed to explain and use NODUS",async()=>{
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ['"micro-work.html"','"micro-work.js"','"micro-work.css"','"experience.css"','"contact.html"','"founder.html"','"customer.html"','"customer-sales.html"','"customer-sales-import.js"','"customer-sales-import-loader.js"','"customer-workspace.css"','"customer-workspace-ui.js"','"customers.html"','"sales.html"','"product.html"','"trust.html"'])assert.ok(build.includes(asset),"missing public asset "+asset);
 for(const route of ['"/use":"micro-work.html"','"/work":"micro-work.html"','"/product":"product.html"','"/intelligence":"workspace.html"','"/assets":"workspace.html"','"/operations":"workspace.html"','"/intelligence-system":"intelligence.html"','"/product-assets":"product-assets.html"','"/operating-model":"operations.html"','"/solutions":"solutions.html"','"/company":"company.html"','"/trust":"trust.html"','"/pricing":"pricing.html"','"/docs":"docs.html"','"/contact":"contact.html"','"/demo":"micro-work.html"','"/operating-cycle":"operations.html"','"/pilot":"solutions.html"','"/customer.html":"customer.html"','"/customer-sales":"customer-sales.html"','"/customer-sales.html":"customer-sales.html"','"/customers.html":"customers.html"','"/sales.html":"sales.html"','"/billing.html":"pricing.html"'])assert.ok(build.includes(route),"unexpected public route "+route);
});

test("the public product site explains its system and trust boundaries",async()=>{
 const page=await read("index.html");
 assert.match(page,/deterministic code/);
 assert.match(page,/evidence/);
 assert.ok(page.includes("Independence<br>must be earned"));
 assert.match(page,/business-system execution/);
 assert.match(page,/source URLs, quotations/);
});

test("operating-cycle proof keeps calculations separate from claims",async()=>{
 const html=await read("operating-cycle.html");
 const js=await read("operating-cycle.js");
 assert.match(html,/Run the operating cycle/);
 assert.match(html,/VALUE UNDER REVIEW/);
 assert.match(html,/does not prove that revenue was recovered/i);
 assert.match(js,/from "\.\/sales-engine\.js"/);
 assert.match(js,/analyzeSalesPipeline/);
});

test("production monitor checks the NODUS site and separate live workbench",async()=>{
 const workflow=await read(".github/workflows/production-monitor.yml");
 for(const fragment of [
  'fetch_page "/" /tmp/nodus-monitor/home.html',
  'fetch_page "/use" /tmp/nodus-monitor/use.html',
  'fetch_page "/micro-work.css"',
  'fetch_page "/micro-work.js"',
  'fetch_page "/contact"',
  'NODUS — Website intelligence built on evidence',
  'NODUS / WEBSITE INTELLIGENCE',
  'guestSessionAssetPersistence',
  'publicGuestWorkbench',
  'public-workbench-available',
  'businessSystemIntegrations'
 ])assert.ok(workflow.includes(fragment),"monitor missing "+fragment);
});
test("privacy and terms pages remain clearly marked as unreviewed drafts",async()=>{
 for(const file of ["privacy.html","terms.html"]){const html=await read(file);assert.match(html,/DRAFT — NOT LEGALLY REVIEWED/);assert.match(html,/must be reviewed|must be completed|working draft/i);}
});

test("public styles and scripts referenced by the workbench exist",async()=>{
 for(const file of ["micro-work.html","micro-work.js","micro-work.css","experience.css","product.html","trust.html","assets/nodus-mark.svg"])await access(resolve(root,file));
});

test("pipeline check remains browser-only and uses dark styling",async()=>{
 const html=await read("pipeline-check.html");
 const js=await read("pipeline-check.js");
 assert.match(html,/file stays on this device|customer records remain on this device/i);
 assert.match(html,/color-scheme:dark/);
 assert.match(js,/function parseCSV/);
 assert.doesNotMatch(js,/\bfetch\s*\(/);
});

test("Cloudflare Worker asset publication rebases and rebuilds after concurrent main updates",async()=>{
 const workflow=await read(".github/workflows/checks.yml");
 assert.match(workflow,/for attempt in 1 2 3/);
 assert.match(workflow,/git fetch origin main/);
 assert.match(workflow,/git reset --hard origin\/main/);
 assert.match(workflow,/npm run build/);
 assert.match(workflow,/git push origin HEAD:main/);
 assert.match(workflow,/Could not publish the generated Worker manifest/);
});

test("workspace commercial settings do not expose public subscription checkout",async()=>{
 const ui=await read("workspace.js");
 assert.match(ui,/Commercial engagement/);
 assert.match(ui,/directly/);
 assert.doesNotMatch(ui,/Starter · \$99|Growth · \$299|startCheckout\(plan\)|data-checkout/);
});

test("workspace briefing and operational assets can be exported with source data preserved",async()=>{
 const ui=await read("workspace.js");
 assert.match(ui,/const briefingDocument=/);
 assert.match(ui,/const assetDocument=/);
 assert.match(ui,/data-export-briefing=/);
 assert.match(ui,/data-export-asset=/);
 assert.match(ui,/async function wireDocumentDownloads\(\)/);
 assert.match(ui,/operational_briefing_analyses/);
 assert.match(ui,/source_refs/);
 assert.match(ui,/application\/json;charset=utf-8/);
 assert.match(ui,/text\/markdown;charset=utf-8/);
});


test("backend intelligence engines remain available for future continuity work",async()=>{
 const worker=await read("_worker.js");
 const customerEngine=await read("engine/customer-sales.js");
 const centralEngine=await read("engine/central-intelligence.js");
 assert.match(worker,/from "\.\/engine\/customer-sales\.js"/);
 assert.match(customerEngine,/from "\.\/central-intelligence\.js"/);
 assert.match(centralEngine,/from "\.\/sales-agent\.js"/);
 const build=await read("scripts/build-worker.mjs");
 for(const asset of ["workspace.html","workspace.css","workspace.js","supabase-config.js","access.html","access.css","access.js"])assert.ok(build.includes('"'+asset+'"'),"private workspace asset must be embedded: "+asset);
});

test("public workbench stays open while persistent business routes use the authenticated workspace",async()=>{
 const build=await read("scripts/build-worker.mjs");
 assert.ok(build.includes('"/work":"micro-work.html"'));
 assert.ok(build.includes('"/access":"access.html"'));
 assert.ok(build.includes('"/workspace":"workspace.html"'));
 for(const route of ["/feed","/daily-briefings","/weekly-reports","/commitments","/opportunities","/risks","/clients","/projects","/tasks","/memory","/insights","/assets","/intelligence"])assert.ok(build.includes('"'+route+'":"workspace.html"'),"persistent route must open authenticated workspace: "+route);
 const access=await read("access.html");
 const auth=await read("access.js");
 assert.match(access,/id="access-form"/);
 assert.match(auth,/signInWithOtp/);
 assert.match(auth,/new URL\("\/workspace",location.origin\)/);
 assert.match(auth,/shouldCreateUser:true/);
 assert.match(auth,/location\.replace\("\/workspace"\)/);
});
