const MAX_ROWS = 50_000;

export function parseCsvRecords(source, options = {}) {
  if (typeof source !== "string") throw new Error("CSV source must be text.");
  const maxRows = Number.isInteger(options.maxRows) ? Math.max(1, Math.min(MAX_ROWS, options.maxRows)) : MAX_ROWS;
  const input = source.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], field = "", quoted = false, closedQuote = false;

  const pushField = () => { row.push(field); field = ""; closedQuote = false; };
  const pushRow = () => {
    pushField();
    if (row.some(value => value.trim() !== "")) rows.push(row);
    row = [];
    if (rows.length > maxRows + 1) throw new Error("CSV exceeds the row limit.");
  };

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closedQuote = true; }
      } else field += char;
      continue;
    }
    if (closedQuote && char !== "," && char !== "\n" && char !== "\r" && char !== " " && char !== "\t") {
      throw new Error("Unexpected character after a quoted CSV field.");
    }
    if (char === '"' && field.length === 0 && !closedQuote) { quoted = true; continue; }
    if (char === '"' && !closedQuote) throw new Error("Unexpected quote inside an unquoted CSV field.");
    if (char === ",") { pushField(); continue; }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i++;
      pushRow();
      continue;
    }
    if (!closedQuote) field += char;
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (field.length || row.length) pushRow();
  if (!rows.length) return [];
  const headers = rows[0].map(value => value.trim().toLowerCase().replace(/[ -]+/g, "_"));
  const normalized = headers.map(value => value.toLowerCase());
  if (headers.some(value => !value)) throw new Error("CSV headers cannot be empty.");
  if (new Set(normalized).size !== normalized.length) throw new Error("CSV contains duplicate headers.");
  const records = [];
  for (let index = 1; index < rows.length; index++) {
    const values = rows[index];
    if (values.length !== headers.length) throw new Error("CSV row " + (index + 1) + " has " + values.length + " columns; expected " + headers.length + ".");
    const record = {};
    headers.forEach((header, column) => { record[header] = values[column].trim(); });
    records.push(record);
  }
  return records;
}
