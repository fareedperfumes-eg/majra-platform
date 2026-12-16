// قارئ CSV واحد للمشروع: بيحترم علامات التنصيص والفواصل جوه الحقل.
// ممنوع split(",") على سطر CSV — ٥٢ صف في page-offsets.csv فيهم فواصل، وsplit بيزحزح الأعمدة بصمت.
export function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

export function readCsvLines(text) {
  return String(text).replace(/^\uFEFF/, "").split(/\r?\n/);
}

export function readCsvObjects(text) {
  const lines = readCsvLines(text).filter((l) => l.trim() && !l.startsWith("#"));
  if (!lines.length) return { header: [], rows: [] };
  const header = parseCsvLine(lines[0]).map((h) => h.trim());
  const rows = lines.slice(1).map((l) => {
    const cells = parseCsvLine(l);
    const o = {};
    header.forEach((h, i) => { o[h] = (cells[i] ?? "").trim(); });
    return o;
  });
  return { header, rows };
}

// قارئ سجلات كامل: الحقل المنصّص ممكن يحتوي سطر جديد (RFC 4180)، فالسطر مش سجل.
// قراءة سطر-بسطر بتشوف السجل المتعدد كأنه «صفوف مكسورة» — وده غلط في القارئ مش في الملف.
export function parseCsvRecords(text) {
  const src = String(text).replace(/^\uFEFF/, "");
  const out = [];
  let cells = [], cur = "", q = false, line = 1, startLine = 1, seen = false;
  const pushCell = () => { cells.push(cur); cur = ""; };
  const pushRecord = () => { pushCell(); out.push({ cells, line: startLine }); cells = []; seen = false; };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (!seen && ch !== "\n" && ch !== "\r") { startLine = line; seen = true; }
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else {
        if (ch === "\n") line++;
        cur += ch;
      }
    } else if (ch === '"') { q = true; seen = true; }
    else if (ch === ",") { pushCell(); seen = true; }
    else if (ch === "\n") { pushRecord(); line++; }
    else if (ch === "\r") { /* CR بيتجاهل */ }
    else { cur += ch; seen = true; }
  }
  if (seen || cur.length || cells.length) pushRecord();
  return out.filter((r) => !(r.cells.length === 1 && !r.cells[0].trim()));
}

export function readCsvObjectsMulti(text) {
  const records = parseCsvRecords(text).filter((r) => !String(r.cells[0] || "").trim().startsWith("#"));
  if (!records.length) return { header: [], rows: [] };
  const header = records[0].cells.map((h) => h.trim());
  const rows = records.slice(1).map((r) => {
    const o = { __line: r.line, __cells: r.cells };
    header.forEach((h, i) => { o[h] = (r.cells[i] ?? "").trim(); });
    return o;
  });
  return { header, rows };
}
