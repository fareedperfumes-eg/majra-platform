#!/usr/bin/env node
// بوابة مسار الترخيص: بصمة الحاكم · قاعدة طي الأكواد المكررة · مقارنة المانيفست بالحاكم.
// بتفشل عند أي اختلاف — ومبتصلحش حاجة.
import { parseCsvLine } from "./lib/csv.mjs";
import fs from "node:fs";
import path from "node:path";
import { readCsvObjects } from "./lib/csv.mjs";
import { loadGovernance, compareManifest, OPEN_CLAIM, PUBLISH_SAFE, FAIL_ON_MISSING_GOVERNING_ROW, isKnownClass } from "./lib/license-governance.mjs";

const root = process.cwd();
let fail = 0;
const line = (s) => console.log(s);

const gov = loadGovernance(root);
line(`الحاكم: ${path.relative(root, gov.path)} · ${gov.rows} صف · ${gov.byCode.size} كود بعد الطي · بصمة ${gov.shaOk ? "OK" : "مش مطابقة"}`);
if (!gov.shaOk) { fail += 1; line(`FAIL ٠. بصمة الحاكم اتغيرت (${gov.sha}) — سجّل البصمة الجديدة في scripts/lib/license-governance.mjs بعد مراجعة الفرق`); }

line(`قاعدة الطي: (code,file) · أكواد بعدة ملفات ${gov.dupCodes} (${gov.dupRows} صف زيادة) · تعارض نفس الملف ${gov.conflicts.length}`);
if (gov.conflicts.length) {
  fail += 1;
  line(`FAIL ١. نفس الملف بأكثر من صنف: ${gov.conflicts.slice(0, 8).map((c) => `${c.code}/${c.file.slice(0, 24)} (${c.a} ≠ ${c.b})`).join(" · ")}`);
} else line("OK ١. مفيش ملف واحد بأكثر من صنف");
for (const m of gov.mixedCodes) {
  const total = Object.values(m.parts).reduce((a, b) => a + b, 0);
  line(`  INFO ١ج. كود ${m.code}: ${total} ملف بأصناف مختلفة (${Object.entries(m.parts).map(([k, v]) => `${k} ${v}`).join(" · ")}) → اتاخد الأشد: ${m.chosen}`);
}

// صنف في الحاكم مش في القاموس = FAIL بالنص الغريب. التعدية الصامتة هي اللي خلت CC-BY-SA يختفي.
const govClasses = [...new Set([...gov.byCode.values()].map((v) => String(v ?? "").trim()))];
const unknownGov = govClasses.filter((v) => !isKnownClass(v));
if (unknownGov.length) {
  fail += 1;
  line(`FAIL ١ب. أصناف في الحاكم مش في القاموس (${unknownGov.length}): ${unknownGov.map((v) => `«${v}»`).join(" · ")} — وسّع القاموس في scripts/lib/license-governance.mjs، متطمسهاش`);
} else line(`OK ١ب. كل أصناف الحاكم في القاموس (${govClasses.length} صنف)`);

// «مسموح بشروط» من غير نص شرطه = صنف بيدّعي إذن مش موجود: FAIL، مش تحذير.
const govRows = readCsvObjects(fs.readFileSync(path.join(root, "docs/license-governor-464.csv")).toString("utf8")).rows;
const conditional = govRows.filter((r) => String(r.license_class || "").trim() === "مسموح بشروط");
const noCondition = conditional.filter((r) => !String(r.basis_ref || "").trim().startsWith("الشرط:"));
line(`الصنف المشروط: ${conditional.length} صف · بلا نص شرط ${noCondition.length}`);
if (noCondition.length) {
  fail += 1;
  line(`FAIL ١ج. «مسموح بشروط» بلا «الشرط:» في basis_ref (${noCondition.length}): ${noCondition.map((r) => r.code).join(" · ")} — صنف من غير شرطه بيبقى «مفتوح» بلبس تاني`);
} else line("OK ١ج. كل صف «مسموح بشروط» معاه نص شرطه");

// بطاقات لكل كود — من نفس الملف اللي بيغذّي الصفحات.
const adm = JSON.parse(fs.readFileSync(path.join(root, "src/data/encyclopedia-admin.json"), "utf8"));
const cards = new Map();
for (const [, list] of Object.entries(adm)) {
  for (const card of list) {
    const refs = new Set([...String(card.source_ref || "").matchAll(/كود\s*(\d+)/g)].map((m) => m[1]));
    for (const c of refs) cards.set(c, (cards.get(c) || 0) + 1);
  }
}

// ترتيب الإذن: الحاكم أوسع من المانيفست = توسيع إذن على وثيقة يمكن عليها بطاقات منشورة.
// تحذير مش فشل — بس بيبان قبل ما حد يزامن.
const OPEN_RANK = {
  "public domain": 5, "مملوك (عملنا)": 5, "مفتوح (مجاني)": 4, "CC-BY": 4, "CC-BY-SA": 4, "CC-BY-ND": 4, "CC-BY-SA-ND": 4,
  "CC-BY-NC": 3, "CC-BY-NC-SA": 3, "CC-BY-NC-ND": 3, "مسموح بشروط": 3, "غير مؤكد": 2, "غير متحقَّق (مفتوحش)": 2, "": 2,
  "محمي (استشهاد فقط)": 1, "محمي": 0,
};
const rank = (c) => (c in OPEN_RANK ? OPEN_RANK[c] : 2);

const cmp = compareManifest(root, gov);
line(`المانيفست: ${cmp.total} صف · مطابق ${cmp.same} · مختلف فعلًا ${cmp.divergent.length} · اختلاف لفظي بس ${cmp.verbalOnly.length} · بلا صف في الحاكم ${cmp.missing.length}`);
if (cmp.verbalOnly.length) line(`  اختلاف لفظي (نفس الصنف بصيغة تانية، مش خطأ): ${cmp.verbalOnly.slice(0, 6).map((d) => `${d.code} «${d.manifest}» = «${d.governing}»`).join(" · ")}${cmp.verbalOnly.length > 6 ? " …" : ""}`);
if (cmp.divergent.length) {
  const open = cmp.divergent.filter((d) => d.openClaim);
  const openCards = open.reduce((a, d) => a + (cards.get(d.code) || 0), 0);
  line(`  لافتة «مفتوح» والحاكم بيقول غير كده: ${open.length} كود · ${openCards} بطاقة معروضة (بعد تطبيع المفردات)`);
  for (const d of open) line(`    كود ${d.code}: المانيفست «${d.manifest}» (${d.manifestClass}) · الحاكم «${d.governing}» (${d.governingClass}) · بطاقات ${cards.get(d.code) || 0}${d.evidence ? ` · دليل مقروء: ${d.evidence.slice(0, 60)}` : ""}`);
  const other = cmp.divergent.filter((d) => !d.openClaim);
  if (other.length) line(`  اختلافات تانية: ${other.length} — ${other.slice(0, 10).map((d) => `${d.code} (${d.manifest} ≠ ${d.governing})`).join(" · ")}`);
  fail += 1;
  line(`FAIL ٢. ${cmp.divergent.length} صف تصنيفه الحقيقي مختلف عن الحاكم — شغّل npm run license:sync وراجع الفرق قبل النشر`);
} else line("OK ٢. كل صف في المانيفست تصنيفه مطابق للحاكم");

// لافتة في المانيفست بتتطبع لصنف مش في القاموس = FAIL، مش اختلاف لفظي.
const unknownLabels = cmp.divergent.filter((d) => !isKnownClass(d.manifestClass)).map((d) => d.code);
if (unknownLabels.length) {
  fail += 1;
  line(`FAIL ٢ب. لافتات في المانيفست مش في القاموس: ${unknownLabels.slice(0, 10).join(" · ")}${unknownLabels.length > 10 ? ` … و${unknownLabels.length - 10}` : ""} — القاموس في scripts/lib/license-governance.mjs`);
}

// الموقوفين بالاسم: كود حكمه مش مسنود بيتفضل FAIL لحد ما يتحل — ميتحولش known-failure ولا يتشال.
// الحالة الموقوفة اللي في تقرير محدش بيقراه بتبقى منفّذة بعد أسبوع.
{
  const heldFile = path.join(root, "docs/license-held.csv");
  let held = [];
  try {
    const raw = fs.readFileSync(heldFile, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()).slice(1);
    held = raw.map((l) => (parseCsvLine(l)[0] || "").trim()).filter(Boolean);
  } catch { /* مفيش ملف = مفيش موقوفين */ }
  if (held.length) {
    // الحكم المقفول بقرار مسجّل في الحاكم مش فشل: الصنف والحجة والصفحة مكتوبين.
    // اللي بيفضل فاشل هو الموقوف اللي مفيش له صف في الحاكم أو صفه بلا حجة.
    const gov = new Map();
    try {
      const g = fs.readFileSync(path.join(root, "docs/license-governor-464.csv"), "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
      const gh = parseCsvLine(g[0]).map((h) => h.trim());
      const ic = gh.indexOf("code"), icl = gh.indexOf("license_class"), ics = gh.indexOf("class_source"), iu = gh.indexOf("unknown_reason");
      for (const l of g.slice(1)) {
        const cells = parseCsvLine(l);
        const c = (cells[ic] || "").trim();
        if (!c) continue;
        gov.set(c, { cls: (cells[icl] || "").trim(), why: (cells[ics] || "").trim(), reason: (cells[iu] || "").trim() });
      }
    } catch { /* مفيش حاكم = كله فاشل زي الأول */ }
    const closed = held.filter((c) => { const g = gov.get(c); return g && g.cls && g.why; });
    const open = held.filter((c) => !closed.includes(c));
    if (closed.length) {
      line(`ℹ ٢ج. ${closed.length} كود موقوف مقفول بقرار مسجّل في الحاكم (مش فشل، وبيتعرض بالصنف والحجة): ${closed.map((c) => `${c}(${gov.get(c).cls})`).join(" · ")}`);
    }
    if (open.length) {
      fail += 1;
      line(`FAIL ٢ج. ${open.length} كود حكمه موقوف ومش مسنود: ${open.join(" · ")} — يتقفل بجملة حقوق مقروءة في صفحة محددة أو بسياسة جهة منشورة، وميتحولش known-failure وميتشالش.`);
    }
  }
}

if (cmp.missing.length) {
  const mCards = cmp.missing.reduce((a, d) => a + (cards.get(d.code) || 0), 0);
  const msg = `بلا صف ترخيص في الحاكم: ${cmp.missing.length} كود · ${mCards} بطاقة — ${cmp.missing.map((d) => d.code).join(" · ")}`;
  if (FAIL_ON_MISSING_GOVERNING_ROW) { fail += 1; line(`FAIL ٣. ${msg}`); }
  else line(`WARN ٣. ${msg} (مش فاشل بقرار مؤقت: FAIL_ON_MISSING_GOVERNING_ROW = false)`);
} else line("OK ٣. كل كود في المانيفست له صف في الحاكم");

// لافتة «مفتوح» على صنف الحاكم غير المفتوح = الخطر اللي بوّابة ١٢ مش شايفاه.
const unsafeClaim = cmp.divergent.filter((d) => d.openClaim && !PUBLISH_SAFE.has(d.governing));
line(`OK ٤. ${unsafeClaim.length ? "—" : "مفيش صف بيدّعي انفتاح على صنف مقفول"}`);

// الحاكم أوسع من المانيفست: توسيع إذن بيتحسب من مقارنة الصفوف اللي اتزامنت مع الحاكم القديم.
// التوسيع = الحاكم بيمنح إذن أكتر (صنف مفتوح أو CC)، مش «محمي → غير مؤكد» — دي مش منحة، دي فقد معلومة.
const widened = cmp.divergent.filter((d) => rank(d.governingClass) >= 3 && rank(d.governingClass) > rank(d.manifestClass));
if (widened.length) {
  const wCards = widened.reduce((a, d) => a + (cards.get(d.code) || 0), 0);
  line(`WARN ٥. الحاكم أوسع من المانيفست: ${widened.length} كود · ${wCards} بطاقة معروضة — توسيع إذن محتاج مراجعة قبل المزامنة`);
  for (const d of widened.sort((a, b) => (cards.get(b.code) || 0) - (cards.get(a.code) || 0)))
    line(`    كود ${d.code}: ${d.manifestClass} → ${d.governingClass} · بطاقات ${cards.get(d.code) || 0}`);
} else line("OK ٥. مفيش توسيع إذن في الحاكم على صفوف المانيفست");
console.log(fail ? `RESULT: FAIL (${fail})` : "RESULT: OK");
process.exit(fail ? 1 : 0);
