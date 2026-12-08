// سقف مش حيطة: وثيقة ترقيمها N-M (chapter_page) وإزاحتها مسجلة `constant` = دين قديم.
// البوابة مش بتفشّل الـ٩٦ القدام — بوابة بتفشّل ٩٦ وثيقة في يوم واحد بتتعلّم تتخطى.
// اللي بتعمله: الدين ميتوسعش (أي كود جديد = FAIL)، وبيقل لوحده كل ما حد يصلح واحد.
import fs from "node:fs";
import path from "node:path";
import { notMeasured } from "./lib/gate.mjs";
const ROOT = process.cwd();
const csv = (t) => t.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()).map((l) => {
  const o = []; let c = "", q = false;
  for (let i = 0; i < l.length; i++) { const ch = l[i];
    if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { o.push(c); c = ""; } else c += ch; }
  o.push(c); return o;
});
const MAP = path.join(ROOT, "docs/page-number-map.csv");
if (!fs.existsSync(MAP)) notMeasured("check-offset-kind", "docs/page-number-map.csv مش موجود — مفيش صفوف تتقارن");
const rows = csv(fs.readFileSync(MAP, "utf8"));
if (!rows.length) notMeasured("check-offset-kind", "docs/page-number-map.csv فاضي — مفيش ترويسة ولا صفوف");
const head = rows[0].map((x) => x.trim());
const I = (n) => head.indexOf(n);
const iCode = I("code"), iKind = I("offset_kind"), iShape = I("shape"), iStyle = I("number_style");
for (const [n, i] of [["code", iCode], ["offset_kind", iKind]]) if (i < 0) notMeasured("check-offset-kind", `عمود ${n} مش في ترويسة page-number-map.csv — الشكل اتغيّر ومفيش قياس`);
const bad = new Set();
for (const r of rows.slice(1)) {
  const code = String(r[iCode] || "").trim();
  if (!code) continue;
  const kind = String(r[iKind] || "").trim();
  const shape = String(r[iShape] || "").trim();
  const style = String(r[iStyle] || "").trim();
  if (kind !== "constant") continue;
  if (shape === "chapter_page" || /composite/.test(style)) bad.add(code);
}
const cur = [...bad].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const bfile = path.join(ROOT, "docs/offset-kind-baseline.txt");
const base = fs.existsSync(bfile)
  ? fs.readFileSync(bfile, "utf8").split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"))
  : [];
const baseSet = new Set(base);
const fresh = cur.filter((c) => !baseSet.has(c));
const fixed = base.filter((c) => !bad.has(c));
console.log(`صفوف chapter_page/composite مسجلة constant: ${cur.length} · السقف المسجل: ${base.length}`);
if (fixed.length) console.log(`اتصلّح من الدين: ${fixed.length} — ${fixed.slice(0, 10).join(" · ")}${fixed.length > 10 ? ` … و${fixed.length - 10}` : ""}`);
// أول تشغيل: السقف بيتكتب من الوضع الحالي. مفيش سقف = مفيش مقارنة، وكل حاجة «جديدة».
if (!base.length) {
  fs.writeFileSync(bfile, "# سقف الدين: صفوف chapter_page/composite بإزاحة constant. البوابة ترفض أي كود جديد، وتنزل بالرقم لما حد يصلّح.\n" + cur.join("\n") + "\n");
  console.log(`OK · السقف اتأسس: ${cur.length} وثيقة دين قديم · أي كود جديد فوقهم = FAIL`);
  process.exit(0);
}
if (fresh.length) {
  console.log(`FAIL · وثيقة جديدة اتسجلت constant على ترقيم N-M: ${fresh.join(" · ")} — إزاحتها لكل فصل (per_chapter)، مش ثابتة`);
  process.exit(1);
}
if (!base.length || cur.length < base.length) {
  fs.writeFileSync(bfile, "# سقف الدين: صفوف chapter_page/composite بإزاحة constant. البوابة ترفض أي كود جديد، وتنزل بالرقم لما حد يصلّح.\n" + cur.join("\n") + "\n");
  console.log(`OK · السقف اتحدّث: ${base.length} → ${cur.length}`);
} else {
  console.log(`OK · مفيش وثيقة جديدة · الدين ${cur.length} زي السقف`);
}
