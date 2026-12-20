import { runOperationalIntelligence } from "/engine/operational-kernel.js";
import { compareMonitorRuns, createMonitorBriefing } from "/engine/monitor-state.js";

const $ = selector => document.querySelector(selector);
const state = {
  directory: null, timer: null, previous: [], latest: null, events: [],
  busy: false, running: false, scanCount: 0
};
const names = ["invoices.csv", "payments.csv", "contracts.csv", "commitments.csv"];
const setStatus = value => { $("#status").textContent = value; };
const database = () => new Promise((resolve, reject) => {
  const request = indexedDB.open("vishn-operational-monitor", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("handles");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function saveDirectory(handle) {
  const db = await database();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("handles", "readwrite");
    tx.objectStore("handles").put(handle, "business-data-folder");
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
  db.close();
}
async function loadDirectory() {
  const db = await database();
  const handle = await new Promise((resolve, reject) => {
    const tx = db.transaction("handles", "readonly"), request = tx.objectStore("handles").get("business-data-folder");
    request.onsuccess = () => resolve(request.result || null); request.onerror = () => reject(request.error);
  });
  db.close(); return handle;
}
async function permission(handle, request = false) {
  const options = { mode: "read" };
  let result = await handle.queryPermission(options);
  if (result !== "granted" && request) result = await handle.requestPermission(options);
  return result;
}
function parseCSV(source) {
  const rows = []; let row = [], cell = "", quoted = false;
  source = String(source).replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (ch === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && next === "\n") i++;
      row.push(cell); if (row.some(value => value.trim())) rows.push(row);
      row = []; cell = "";
    } else cell += ch;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  row.push(cell); if (row.some(value => value.trim())) rows.push(row);
  if (!rows.length) return [];
  const headers = rows.shift().map(value => value.trim().toLowerCase().replace(/[ -]+/g, "_"));
  if (new Set(headers).size !== headers.length) throw new Error("CSV has duplicate column names.");
  return rows.map(values => Object.fromEntries(headers.map((key, index) => [key, (values[index] ?? "").trim()])));
}
async function readDataset(directory) {
  const data = { invoices: [], payments: [], contracts: [], commitments: [] }, present = [];
  for (const name of names) {
    try {
      const handle = await directory.getFileHandle(name);
      const file = await handle.getFile();
      const text = await file.text();
      const key = name.slice(0, -4);
      data[key] = parseCSV(text);
      present.push({ name, size: file.size, modified: file.lastModified, count: data[key].length });
    } catch (error) {
      if (error.name !== "NotFoundError") throw new Error("Cannot read " + name + ": " + error.message);
    }
  }
  if (!present.length) throw new Error("No supported CSV files found. Add at least one of: " + names.join(", "));
  return { data, present };
}
function renderMetrics(report, events) {
  const values = [
    [report.operations.length, "ACTIVE OPERATIONS"],
    [report.operations.filter(item => item.severity === "critical").length, "CRITICAL"],
    [report.operations.filter(item => item.severity === "high").length, "HIGH PRIORITY"],
    [events.filter(item => item.type === "new_operation").length, "NEW THIS SCAN"]
  ];
  $("#metrics").replaceChildren(...values.map(([value, label]) => {
    const box = document.createElement("div"), strong = document.createElement("strong"), span = document.createElement("span");
    strong.textContent = String(value); span.textContent = label; box.append(strong, span); return box;
  }));
}
function renderOperations(operations) {
  const root = $("#operations"); root.replaceChildren();
  if (!operations.length) { const p = document.createElement("p"); p.className = "empty"; p.textContent = "No configured operational exceptions were detected in the current files. This does not prove that the business has no risks."; root.append(p); return; }
  for (const operation of operations) {
    const card = document.createElement("article"); card.className = "operation";
    const head = document.createElement("div"); head.className = "operation-head";
    const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = operation.severity + " / " + operation.category.replaceAll("_", " ");
    const status = document.createElement("small"); status.textContent = "AWAITING HUMAN REVIEW";
    head.append(tag, status);
    const title = document.createElement("h4"); title.textContent = operation.finding_title;
    const summary = document.createElement("p"); summary.textContent = operation.finding_summary;
    const owner = document.createElement("small"); owner.textContent = "WORKER · " + operation.assigned_worker.replaceAll("_", " ") + " · PRIORITY " + operation.priority_score;
    const steps = document.createElement("ol"); steps.className = "steps";
    for (const step of operation.work_steps) { const li = document.createElement("li"); li.textContent = step; steps.append(li); }
    const evidence = document.createElement("p"); evidence.textContent = "EVIDENCE · " + operation.inputs.map(item => item.record_type + ":" + item.record_id + " (" + item.resolution + ")").join(" · ");
    const boundary = document.createElement("p"); boundary.textContent = "AUTHORITY · " + operation.authority_boundary;
    card.append(head, title, summary, owner, steps, evidence, boundary); root.append(card);
  }
}
function renderEvents(events) {
  const root = $("#events"); root.replaceChildren();
  if (!events.length) { const p = document.createElement("p"); p.className = "empty"; p.textContent = "No new changes detected in this scan."; root.append(p); return; }
  for (const event of events) {
    const card = document.createElement("article"); card.className = "event";
    const head = document.createElement("div"); head.className = "event-head";
    const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = event.type.replaceAll("_", " ");
    const id = document.createElement("small"); id.textContent = event.operation_id;
    const title = document.createElement("p"); title.textContent = event.title || event.operation_id;
    head.append(tag, id); card.append(head, title);
    if (event.note) { const note = document.createElement("p"); note.textContent = event.note; card.append(note); }
    root.append(card);
  }
}
async function scan() {
  if (!state.directory || state.busy) return;
  state.busy = true; $("#scan").disabled = true;
  try {
    const { data, present } = await readDataset(state.directory);
    const report = runOperationalIntelligence({
      workspaceId: "local-folder-monitor",
      objective: "Continuously detect and prepare evidence-backed financial and contractual operations.",
      ...data, now: new Date().toISOString()
    });
    const events = state.scanCount ? compareMonitorRuns(state.previous, report.operations) :
      report.operations.map(item => ({ type: "new_operation", operation_id: item.id, title: item.finding_title, severity: item.severity }));
    state.previous = report.operations; state.latest = report; state.events = events; state.scanCount++;
    const briefing = createMonitorBriefing(report, events);
    renderMetrics(report, events); renderOperations(report.operations); renderEvents(events);
    $("#last-scan").textContent = "Last checked " + new Date(briefing.generated_at).toLocaleString() + " · " + present.map(item => item.name + " (" + item.count + ")").join(" · ");
    $("#queue-state").textContent = report.operations.length + " PLANS · " + report.operation_summary.unsupported_findings + " UNSUPPORTED FINDINGS WITHHELD";
    $("#export").disabled = false;
    setStatus("Scan " + state.scanCount + " complete. " + report.operations.length + " operation plan(s) are awaiting human review. No external actions were executed.");
  } catch (error) {
    setStatus("Scan failed: " + error.message + ". Previous results have not been overwritten.");
  } finally {
    state.busy = false; $("#scan").disabled = !state.directory;
  }
}
function start() {
  if (!state.directory || state.running) return;
  state.running = true;
  const interval = Math.max(60000, Number($("#interval").value) || 300000);
  state.timer = setInterval(() => { if (!document.hidden) scan(); }, interval);
  $("#start").disabled = true; $("#stop").disabled = false;
  setStatus("Monitoring active. The folder is checked every " + Math.round(interval / 60000) + " minute(s) while this page remains open.");
  scan();
}
function stop() {
  if (state.timer) clearInterval(state.timer);
  state.timer = null; state.running = false;
  $("#start").disabled = !state.directory; $("#stop").disabled = true;
  setStatus("Monitoring paused. Existing results remain visible.");
}
$("#connect").addEventListener("click", async () => {
  try {
    if (!window.showDirectoryPicker || !window.indexedDB) throw new Error("This browser does not support persistent local folder access. Use a recent Chromium-based browser over HTTPS.");
    const directory = await window.showDirectoryPicker({ mode: "read" });
    const access = await permission(directory, true);
    if (access !== "granted") throw new Error("Read permission was not granted.");
    state.directory = directory; await saveDirectory(directory);
    $("#folder-name").textContent = directory.name;
    $("#source-health").textContent = "Read-only folder access granted. Source contents stay on this device.";
    $("#start").disabled = false; $("#scan").disabled = false;
    setStatus("Folder connected. Starting the first operational scan.");
    start();
  } catch (error) { if (error.name !== "AbortError") setStatus(error.message); }
});
$("#start").addEventListener("click", start);
$("#stop").addEventListener("click", stop);
$("#scan").addEventListener("click", scan);
$("#interval").addEventListener("change", () => { if (state.running) { stop(); start(); } });
$("#export").addEventListener("click", () => {
  if (!state.latest) return;
  const payload = { report: state.latest, monitor_events: state.events, exported_at: new Date().toISOString() };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const link = document.createElement("a"); link.href = url; link.download = "vishn-operational-monitor-report.json"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
window.addEventListener("beforeunload", stop);
(async () => {
  try {
    const saved = await loadDirectory();
    if (!saved) return;
    if (await permission(saved) === "granted") {
      state.directory = saved; $("#folder-name").textContent = saved.name;
      $("#source-health").textContent = "Previously connected folder. Read permission is still active.";
      $("#start").disabled = false; $("#scan").disabled = false; start();
    } else setStatus("A previously connected folder was found. Reconnect it to renew read permission.");
  } catch (error) { setStatus("Could not restore the saved folder connection: " + error.message); }
})();
