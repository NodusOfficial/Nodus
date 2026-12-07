const REQUIRED = ["name", "need"];
const STAGES = new Set(["new", "qualified", "contacted", "pilot", "proposal", "negotiation", "won", "lost"]);
const HEADERS = new Set(["name","email","company","role","need","stage","deal_value","currency","next_follow_up_at"]);

function rowsFromCsv(source) {
  const text = String(source ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell.length === 0) quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  row.push(cell);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

export function parseSalesLeadCsv(source, { maxRows = 100 } = {}) {
  const rows = rowsFromCsv(source);
  if (!rows.length) throw new Error("CSV is empty.");
  const headers = rows.shift().map(value => value.trim().toLowerCase());
  if (headers.some(value => !value)) throw new Error("CSV contains an empty column heading.");
  if (new Set(headers).size !== headers.length) throw new Error("CSV contains duplicate column headings.");
  const unknown = headers.filter(value => !HEADERS.has(value));
  if (unknown.length) throw new Error("Unsupported CSV column(s): " + unknown.join(", "));
  for (const required of REQUIRED) if (!headers.includes(required)) throw new Error("CSV requires a '" + required + "' column.");
  if (rows.length > maxRows) throw new Error("CSV exceeds the " + maxRows + "-row import limit.");
  const seenEmails = new Set();
  const leads = rows.map((values, index) => {
    if (values.length > headers.length) throw new Error("Row " + (index + 2) + " has more values than the header.");
    const item = Object.fromEntries(headers.map((header, i) => [header, String(values[i] ?? "").trim()]));
    item.name = item.name.slice(0, 100);
    item.need = item.need.slice(0, 2000);
    item.email = String(item.email || "").toLowerCase().slice(0, 200);
    item.company = (item.company || "").slice(0, 120);
    item.role = (item.role || "").slice(0, 100);
    item.stage = (item.stage || "new").toLowerCase();
    item.currency = (item.currency || "USD").toUpperCase();
    item.next_follow_up_at = item.next_follow_up_at || "";
    if (!item.name || !item.need) throw new Error("Row " + (index + 2) + " requires name and need.");
    if (!STAGES.has(item.stage)) throw new Error("Row " + (index + 2) + " has an unsupported sales stage.");
    if (item.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)) throw new Error("Row " + (index + 2) + " has an invalid email.");
    if (item.email && seenEmails.has(item.email)) throw new Error("Duplicate email in CSV: " + item.email);
    if (item.email) seenEmails.add(item.email);
    if (item.deal_value) {
      const amount = Number(item.deal_value);
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Row " + (index + 2) + " has an invalid deal value.");
      item.deal_value = amount;
    } else item.deal_value = null;
    if (item.currency && !/^[A-Z]{3}$/.test(item.currency)) throw new Error("Row " + (index + 2) + " has an invalid currency code.");
    if (item.next_follow_up_at && !/^\d{4}-\d{2}-\d{2}$/.test(item.next_follow_up_at)) throw new Error("Row " + (index + 2) + " follow-up date must use YYYY-MM-DD.");
    return item;
  });
  if (!leads.length) throw new Error("CSV contains a header but no lead rows.");
  return leads;
}
