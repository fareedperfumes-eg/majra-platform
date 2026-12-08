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
