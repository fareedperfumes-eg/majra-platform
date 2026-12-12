#!/usr/bin/env node
// مسار الترخيص: تقاطع تصنيف المكتبة مع الاستشهاد المنشور.
// المخرجات: docs/license-exposure.csv + docs/license-exposure.md — ومبيقراش أي ملف من مسار الإزاحات.
import fs from "node:fs";
import path from "node:path";
import { loadGovernance, GOV_FILE } from "./lib/license-governance.mjs";
import { readCsvObjects } from "./lib/csv.mjs";

const root = process.cwd();
const CHECK = process.argv.includes("--check");
let drift = 0;
const emit = (p, content) => {
  if (!CHECK) { fs.writeFileSync(p, content, "utf8"); return; }
  const cur = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "";
  if (cur !== content) { drift += 1; console.error(`✗ متأخر: ${path.relative(root, p)} — الملف المكومت مش هو اللي السكربت بيطلعه`); }
};
const gov = loadGovernance(root);
const adm = JSON.parse(fs.readFileSync(path.join(root, "src/data/encyclopedia-admin.json"), "utf8"));
const cards = new Map(), chapters = new Map(), volumes = new Map();
for (const [key, list] of Object.entries(adm)) {
  const vol = "v" + key.split("/")[0];
  for (const card of list) {
    const refs = new Set([...String(card.source_ref || "").matchAll(/كود\s*(\d+)/g)].map((m) => m[1]));
    for (const c of refs) {
      cards.set(c, (cards.get(c) || 0) + 1);
      if (!chapters.has(c)) chapters.set(c, new Set());
      chapters.get(c).add(key);
      if (!volumes.has(c)) volumes.set(c, new Set());
      volumes.get(c).add(vol);
    }
  }
}
const ar = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
const cell = (v) => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const codes = [...cards.keys()].sort((a, b) => (cards.get(b) - cards.get(a)) || (Number(a) - Number(b)));
const rows = codes.map((c) => [c, gov.byCode.get(c) ?? "—", cards.get(c), chapters.get(c).size,
  [...volumes.get(c)].sort((x, y) => Number(x.slice(1)) - Number(y.slice(1))).join("/")]);

const csv = ["code,license_class,cards,chapters,volumes", ...rows.map((r) => r.map(cell).join(","))].join("\n") + "\n";
emit(path.join(root, "docs/license-exposure.csv"), csv);

const JUD = {
  "public domain": "يُنشر بحرية", "مفتوح (مجاني)": "يُنشر", "CC-BY": "يُنشر بالإسناد", "مملوك (عملنا)": "يُنشر (عملنا)",
  "CC-BY-SA": "يُنشر بالإسناد · المشاركة بالمثل", "CC-BY-ND": "يُنشر بالإسناد · بلا تعديل", "CC-BY-SA-ND": "يُنشر بالإسناد · المشاركة بالمثل · بلا تعديل",
  "CC-BY-NC": "مسموح للمجاني بالإسناد · ممنوع تجاريًا", "CC-BY-NC-SA": "مسموح للمجاني بالإسناد والمشاركة بالمثل · ممنوع تجاريًا", "CC-BY-NC-ND": "مسموح للمجاني بالإسناد · ممنوع تجاريًا وممنوع التعديل",
  "GNU-FDL": "يُنشر بالإسناد · المشاركة بالمثل (GNU FDL)",
  "مسموح بشروط": "مسموح بشرط مكتوب — راجعه قبل النقل",
  "محمي": "**مقفول** — إذن مطلوب", "محمي (استشهاد فقط)": "**مقفول** — اقتباس لا نسخ",
  "غير مؤكد": "**مقفول** — يتحدد قبل النشر", "غير متحقَّق (مفتوحش)": "**مقفول** — هوية غير مثبتة (الملف الرسمي رجع HTML)", "—": "**مقفول** — بلا حكم",
};
const ORDER = ["public domain", "مفتوح (مجاني)", "CC-BY", "CC-BY-SA", "GNU-FDL", "CC-BY-ND", "CC-BY-SA-ND", "مملوك (عملنا)", "مسموح بشروط", "CC-BY-NC", "CC-BY-NC-SA", "CC-BY-NC-ND", "محمي", "محمي (استشهاد فقط)", "غير مؤكد", "غير متحقَّق (مفتوحش)", "—"];
const agg = new Map();
for (const [, cls, n] of rows) { const a = agg.get(cls) || [0, 0]; agg.set(cls, [a[0] + 1, a[1] + n]); }
const total = rows.reduce((a, r) => a + r[2], 0);
const CLOSED = new Set(["محمي", "محمي (استشهاد فقط)", "غير مؤكد", "غير متحقَّق (مفتوحش)", "—"]);
const SAFE = new Set(["public domain", "مفتوح (مجاني)", "CC-BY", "CC-BY-SA", "CC-BY-ND", "CC-BY-SA-ND", "مملوك (عملنا)", "GNU-FDL"]);
const COND = new Set(["مسموح بشروط"]);
const sumOf = (set) => [...agg].filter(([k]) => set.has(k)).reduce((a, [, v]) => a + v[1], 0);
const closed = sumOf(CLOSED), safe = sumOf(SAFE), nc = sumOf(new Set(["CC-BY-NC", "CC-BY-NC-ND", "CC-BY-NC-SA"])), cond = sumOf(COND);
if (closed + safe + nc + cond !== total) { console.error(`مجموع التقسيم ${closed + safe + nc + cond} ≠ ${total}`); process.exit(1); }
const unclassified = rows.filter((r) => r[1] === "—").map((r) => r[0]).sort((a, b) => Number(a) - Number(b));
const C11 = ["39", "79", "171", "233", "259", "260", "261", "264", "265", "266", "303"];
const c11 = rows.filter((r) => C11.includes(r[0])).reduce((a, r) => a + r[2], 0);
const pct = (x) => ar((x * 100 / total).toFixed(1));

// المقام: إزاي كل صنف في الحاكم اتحدد — مقيس (نص مقروء أو statutory) ولا مش مقيس (مسح بلا مطابقة أو تصنيف عمود).
const govRows = readCsvObjects(fs.readFileSync(path.join(root, GOV_FILE), "utf8")).rows;
const MEASURED = new Set(["read", "statutory"]);
const basis = new Map();
for (const r of govRows) {
  const cls = String(r.license_class || "").trim();
  if (!cls) continue;
  const b = basis.get(cls) || { measured: 0, notMeasured: 0, by: {} };
  const key = String(r.license_basis || "").trim() || "(فاضي)";
  b.by[key] = (b.by[key] || 0) + 1;
  if (MEASURED.has(key)) b.measured += 1; else b.notMeasured += 1;
  basis.set(cls, b);
}

const md = [];
md.push("# تقاطع الترخيص مع الاستشهاد المنشور\n");
md.push(`**المسار:** مولَّد بمسار الترخيص — \`scripts/gen-license-exposure.mjs\` (ضمن \`npm run license:sync\`) — من الملف الحاكم \`docs/inventory-license-classes-2026-12-08.csv\` (٣٥٧ صف · بصمة \`${gov.sha.slice(0, 12)}…\`) ومن \`src/data/encyclopedia-admin.json\` (\`source_ref\`). مبيقراش ولا بيكتب أي ملف من مسار الإزاحات (\`page-offsets\` · \`range-*\` · \`offsets-work-state\`).\n`);
md.push(`**${ar(rows.length)} كود مستشهد به · ${ar(total)} إشارة · مقيس على \`0f54801b26\` (٢٠٢٦-١٢-٠٨).**\n`);
md.push("| التصنيف | أكواد | بطاقات | الحكم |"); md.push("|---|---|---|---|");
for (const k of ORDER) {
  if (!agg.has(k)) continue;
  const name = k === "—" ? "بلا صف في الملف الحاكم" : `\`${k}\``;
  md.push(`| ${name} | ${ar(agg.get(k)[0])} | ${ar(agg.get(k)[1])} | ${JUD[k]} |`);
}
md.push("");
md.push(`**⇒ مقفول للمجاني كما هو: ${ar(closed)} من ${ar(total)} (${pct(closed)}٪) — محمي ${ar(agg.get("محمي")?.[1] ?? 0)} · محمي (استشهاد فقط) ${ar(agg.get("محمي (استشهاد فقط)")?.[1] ?? 0)} · غير مؤكد ${ar(agg.get("غير مؤكد")?.[1] ?? 0)} · بلا حكم ${ar(agg.get("—")?.[1] ?? 0)}.**`);
md.push(`**⇒ مسموح بشرط مكتوب (يتراجع قبل النقل): ${ar(cond)} إشارة — صنف «مسموح بشروط» · الشرط في \`basis_ref\`.**`);
md.push(`**⇒ مسموح للمجاني بالإسناد وممنوع تجاريًا: ${ar(nc)} بطاقة (CC-BY-NC · CC-BY-NC-SA · CC-BY-NC-ND).**`);
md.push(`**⇒ المسار الآمن للمجاني: ${ar(safe)} من ${ar(total)} (${pct(safe)}٪) = public domain + مفتوح + CC-BY + عملنا.**`);
md.push("");
md.push(`**⇒ ${ar(unclassified.length)} كود بلا صف ترخيص في الملف الحاكم (ظاهرين \`—\` مش محذوفين): ${unclassified.map((c) => `\`${c}\``).join(" · ")} — ${ar(agg.get("—")?.[1] ?? 0)} بطاقة.**`);
md.push("");
// ملاحظات مسجّلة على أكواد بعينها — عشان اللي يقرا الصف بعد شهر يعرف حكم الفحص مش التصنيف بس.
const CODE_NOTES = {
  "246": "**`246` (CC-BY-NC-SA · ٨٠ بطاقة): صفر نقل حرفي.** ٢٢ بطاقة قيم وأرقام · ٥٢ شرح مؤلَّف · ٨ اقتباسات لصياغة غلط بتصحّحها · صفر نص لاتيني · صفر معادلة (فحص ٢٠٢٦-١٢-٠٨). الالتزام نظري مش واقعي.",
};
for (const [c, t] of Object.entries(CODE_NOTES)) if (rows.some((r) => r[0] === c)) md.push(t + "\n");
md.push(`**تغيّر في الحاكم:** الأكواد ${C11.map((c) => `\`${c}\``).join(" · ")} بقت \`غير مؤكد\` — ${ar(c11)} بطاقة واقفة عليها. مفيش صف هنا بيقول تصنيف مش موجود في الحاكم.`);
md.push("");
const pd = basis.get("public domain");
if (pd) {
  const parts = Object.entries(pd.by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${ar(n)} ${k}`).join(" + ");
  md.push(`**المقام (من الحاكم، محسوب مش مكتوب):** \`public domain\` ${ar(pd.measured + pd.notMeasured)} = ${ar(pd.measured)} مقيسة + ${ar(pd.notMeasured)} مش مقيسة (${parts}). \`غير مؤكد\` ${ar(basis.get("غير مؤكد")?.measured + basis.get("غير مؤكد")?.notMeasured || 0)} · باقي الأصناف ${ar(govRows.length - (pd.measured + pd.notMeasured) - ((basis.get("غير مؤكد")?.measured ?? 0) + (basis.get("غير مؤكد")?.notMeasured ?? 0)))}.`);
}
md.push("**قرار العرض:** المنصة مبتعرضش رقم تراخيص ثابت. أي عرض يحسبه البناء من الحاكم ويطبع معاه المقام (مقيس · مش مقيس · غير مؤكد).");
md.push("");
md.push("**ملاحظة:** النسخة السابقة قاست على `encyclopedia-admin.json` نسخة ٠٨:٠٢ (٥٧٢٩ إشارة)؛ الرقم فوق مقيس على الحالة الحالية، والفرق ٤٤ إشارة جاي من محتوى اتضاف بعدها (أكبر فرق: `335` ٣→٢٦ · `74` ٥٦→٧٣ · `308` ٢→١٠).");
emit(path.join(root, "docs/license-exposure.md"), md.join("\n") + "\n");
if (CHECK && drift) process.exit(1);
console.log(`exposure: ${rows.length} كود · ${total} إشارة · مقفول ${closed} · آمن ${safe} · NC ${nc}`);
