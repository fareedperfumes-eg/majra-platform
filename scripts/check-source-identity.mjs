#!/usr/bin/env node
/* scripts/check-source-identity.mjs — الكود لوحده مش معرّف.
 *
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: نفس رقم الكود بيدل على وثيقة مختلفة في فهرس المكتبة
 * وفي docs/source-manifest.csv (٣٦٧ = fsea-paper-mdpi في المانيفست وWHO-GDWQ في المكتبة).
 * فبطاقة بتستشهد بـ«كود 372 · ص III-188» مش قابلة للتحقق: الكود موجود، والوثيقة اللي
 * قدام القارئ ممكن تكون تانية. الحل إن الـsource_ref يحمل عنوان الوثيقة كمان.
 *
 * طبقتين:
 *   ١) صارمة: أي بطاقة جديدة أو متعدّلة لازم source_ref بتاعها فيه عنوان يطابق صف المانيفست
 *      لنفس الكود. غير كده FAIL.
 *   ٢) عدّاد: البطاقات القديمة تتعدّ وتتطبع كدَين، مش تفشل — بوابة بتفشل ٦٢٤٧ مرة محدش يقراها.
 */
import fs from "node:fs";
import { contentFp } from "./lib/content-fp.mjs";
import { execSync } from "node:child_process";

const base = process.env.GATE_BASE_REF || "HEAD~1";
{
  const dirty = execSync("git status --porcelain -- content/", { encoding: "utf8" }).trim();
  if (dirty) {
    console.log(`RESULT: NOT_MEASURED — محتوى الشجرة مش نضيف (${dirty.split("\n").length} ملف متغير تحت content/). كومت الأول.`);
    process.exit(0);
  }
}

const norm = (s) => String(s || "")
  .replace(/\.pdf$/i, "")
  .replace(/[\u064B-\u0652]/g, "")
  .replace(/[^0-9A-Za-z\u0621-\u064A]+/g, "")
  .toLowerCase();

// المانيفست: كود → عناوين (اسم الملف + عمود title)
const manRaw = fs.readFileSync("docs/source-manifest.csv", "utf8").replace(/^\uFEFF/, "");
const lines = manRaw.split(/\r?\n/).filter((l) => l.trim());
const splitCsv = (l) => {
  const out = []; let cur = ""; let q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === "," && !q) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
};
const head = splitCsv(lines[0]).map((x) => x.trim());
const iCode = head.indexOf("code");
const iFile = head.indexOf("file");
const iTitle = head.indexOf("title");
import { resolveSourceRef, namesByCodeFrom } from "./lib/source-ref.mjs";

const byCode = new Map();
const rawRows = [];
for (const l of lines.slice(1)) {
  const f = splitCsv(l);
  const code = String(f[iCode] || "").trim();
  if (!code) continue;
  const names = [f[iFile], f[iTitle]].map(norm).filter((x) => x.length > 6);
  rawRows.push({ code, file: f[iFile], title: f[iTitle] });
  // المفتاح رقمي بلا أصفار بادئة — نفس تحويل كود البطاقة بالظبط.
  // قبل كده كان بيتخزن «02» والبطاقة بتسأل عن «2»، فأي كود بصفر بادئ كان بيفشل مهما كتبت في البطاقة.
  const codeKey = String(Number(code.replace(/[\u0660-\u0669]/g, (d) => "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d))));
  if (!byCode.has(codeKey)) byCode.set(codeKey, []);
  byCode.get(codeKey).push(...names);
}

// ١٥ ديسمبر ٢٠٢٦: نفس الكود بيدل على وثيقة مختلفة في السجلين (٣٣٦ = MLIT pamphlet في
// source-manifest وUSBR Water Measurement Manual في library-manifest). البطاقة اللي
// بتحمل عنوان الوثيقة بقت قابلة للتحقق لو العنوان مطابق لصف في أي من السجلين — الشرط
// فضل هو نفسه: عنوان مطابق لصف مسجّل بالكود، مش أي عنوان.
try {
  const libRaw = fs.readFileSync("docs/library-manifest.csv", "utf8").replace(/^\uFEFF/, "");
  const libLines = libRaw.split(/\r?\n/).filter((l) => l.trim());
  const libHead = splitCsv(libLines[0]).map((x) => x.trim());
  const lCode = libHead.indexOf("code"), lFile = libHead.indexOf("file");
  for (const l of libLines.slice(1)) {
    const f = splitCsv(l);
    const code = String(f[lCode] || "").trim();
    if (!code) continue;
    const names = [f[lFile]].map(norm).filter((x) => x.length > 6);
    const codeKey = String(Number(code.replace(/[\u0660-\u0669]/g, (d) => "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(d))));
    if (!byCode.has(codeKey)) byCode.set(codeKey, []);
    byCode.get(codeKey).push(...names);
    rawRows.push({ code, file: f[lFile], title: "" });
  }
} catch { /* مفيش سجل مكتبة: الشرط على سجل المصادر بس */ }

const rawByCode = namesByCodeFrom(rawRows);

const files = execSync("git ls-tree -r --name-only HEAD -- content/encyclopedia", { encoding: "utf8" })
  .trim().split("\n").filter((f) => f.endsWith("cards.json"));

const PAGEISH = /^(?:ص|§|البند|بند|الجزء|ج|Section|Sec|p|pp|PDF|مطبوع|غير مطبوع|و)?\s*[\d.\-\u0660-\u0669IVXivx\s،,؛;()]+$/;
function titlePart(sr) {
  for (const p of String(sr || "").split(/[·|]/)) {
    const q = p.replace(/^\s*كود\s*[0-9]{1,3}\s*/, "").trim();
    if (!q || PAGEISH.test(q)) continue;
    if ((q.match(/[\u0621-\u064A]/g) || []).length >= 8) return q;
    if ((q.match(/[A-Za-z]/g) || []).length >= 8) return q;
  }
  return "";
}
// المفتاح بصمة متن مش معرّف: الترقيم بيغيّر unit_id ومش بيغيّر المحتوى.
const keyOf = (c, i) => contentFp(c);
const baseCards = (f) => {
  const m = new Map();
  try { JSON.parse(execSync(`git show ${base}:${f}`, { encoding: "utf8", maxBuffer: 1 << 28 })).cards?.forEach((c, i) => m.set(keyOf(c, i), true)); } catch { /* ملف جديد */ }
  return m;
};

let scanned = 0, strictOk = 0, debtTitle = 0, debtNoTitle = 0, noCode = 0;
// أنواع معلنة مش بتدّعي مصدر مكتبة: «مؤلَّف · بلا إسناد» · «قياس داخلي · ...» · «فجوة» ·
// «إرشاد» · «معطيات تمرين» · «مرجع خارجي» · «إحالة داخلية». البوابة بتحكم على هوية المصدر،
// فالبطاقة اللي مش بتقول «مصدر» بتتحسب في عدّاد الدَين، مش في الفشل.
// دَين هوية مصدر معلن بالاسم: كل صف بطاقة معروفة، وسببها مكتوب، وبتتطبع كل بناء.
let debtDeclared = 0;
const IDENTITY_DEBT = new Set();
try {
const dt = fs.readFileSync("docs/source-identity-debt.csv", "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
for (const line of dt.slice(1)) { const id = parseCsvLine(line)[0].trim(); if (/^V\d+\.\d+\.\d+$/.test(id)) IDENTITY_DEBT.add(id); }
} catch { /* مفيش ملف: صفر دَين معلن */ }

const problems = [];
for (const f of files) {
  let doc;
  try { doc = JSON.parse(execSync(`git show HEAD:${f}`, { encoding: "utf8", maxBuffer: 1 << 28 })); } catch { continue; }
  const cards = doc.cards || [];
const DECLARED_TYPE = /^(?:مؤلَّف|قياس داخلي|فجوة|إرشاد|انتقال|إنتقال|معطيات تمرين|مرجع خارجي|إحالة داخلية)/;
// «بند مرجعي» (قرار المالك ١٥ ديسمبر ٢٠٢٦): استشهاد بمؤشّر مرقّم (بند § · جدول · شكل) جوّا وثيقة
// مرقّمة مش في مكتبتنا (أدلة USACE · لوائح CFR). هوية المصدر = معرّف الوثيقة + رقم المؤشّر،
// ومطالبته بـ«كود N» بتطلب إن الوثيقة تبقى في المكتبة — وده مش شرط الاستشهاد بها.
// بيتحسب في عدّاد «بلا كود» (دَين معلن) مش في الطبقة الصارمة، واقتباسه شرط في check-body-numbers.
function clauseRefIdentity(sr) {
  const r = String(sr || "").trim();
  const hasDoc = (t) => /[A-Za-z]{2,}[\s-]*\d/.test(t) || /[A-Za-z]{3,}/.test(t);
  const hasNum = (t) => /[A-Za-z0-9٠-٩]/.test(t);
  const i = r.indexOf("§");
  if (i >= 0) return hasDoc(r.slice(0, i).replace(/[·,،;؛\s]+$/g, "").trim()) && hasNum(r.slice(i + 1));
  const mk = r.match(/(الجدول|جدول|الأشكال|الشكل|شكل|\bTables?\b|\bFigures?\b|\bFig\.?|\bSections?\b|\bSec\.?|\bParagraphs?\b|\bPara\.?)/);
  if (mk) return hasDoc(r.slice(0, mk.index).replace(/[·,،;؛\s]+$/g, "").trim()) && hasNum(r.slice(mk.index + mk[0].length));
  return false;
}
const before = baseCards(f);
  cards.forEach((c, i) => {
    const sr = resolveSourceRef(String(c.source_ref || "").trim(), rawByCode);
    if (!sr) return;
    const m = sr.match(/كود\s*([0-9]{1,3})/);
    const changed = !before.has(keyOf(c, i));
    const tp = titlePart(sr);
    if (!changed) {
      if (!m) noCode++;
      else if (tp) debtTitle++; else debtNoTitle++;
      return;
    }
    // «مؤلَّف · بلا إسناد» نوع معلن: البطاقة مش بتدّعي مصدر، فمطالبتها بكود بتقيس
    // حاجة تانية غير اللي البوابة بتحكمها. بتتحسب في عدّاد الدَين (بلا كود) مش كفشل.
    if (DECLARED_TYPE.test(sr) || clauseRefIdentity(sr)) { noCode++; return; }
    if (IDENTITY_DEBT.has(String(c.unit_id || ""))) { debtDeclared++; return; }
    scanned++;
    if (!m) { problems.push(`${f} · ${c.unit_id || "?"}: source_ref بلا كود — «${sr.slice(0, 50)}»`); return; }
    const code = String(Number(m[1]));
    const names = byCode.get(code) || [];
    if (!tp) { problems.push(`${f} · ${c.unit_id || "?"}: كود ${code} بلا عنوان وثيقة — «${sr.slice(0, 50)}»`); return; }
    const nt = norm(tp);
    const hit = names.some((n) => n.includes(nt.slice(0, 18)) || nt.includes(n.slice(0, 18)));
    if (hit) strictOk++;
    else problems.push(`${f} · ${c.unit_id || "?"}: عنوان «${tp.slice(0, 40)}» مش مطابق لعنوان كود ${code} في المانيفست`);
  });
}
console.log(`كوميت القياس: ${execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim()}`);
console.log(`الطبقة الصارمة (بطاقات جديدة/متعدّلة): ${scanned} اتفحصت · ${strictOk} مطابقة · ${problems.length} مش مطابقة`);
console.log(`دَين هوية مصدر معلن بالاسم: ${debtDeclared} بطاقة (docs/source-identity-debt.csv)`);
console.log(`العدّاد (دَين قديم، مش فشل): ${debtTitle} فيها عنوان · ${debtNoTitle} بلا عنوان · ${noCode} بلا كود · الإجمالي ${debtTitle + debtNoTitle + noCode}`);
for (const p of problems.slice(0, 15)) console.log(`✗ ${p}`);
if (problems.length > 15) console.log(`… و${problems.length - 15} غيرهم`);
if (!scanned) { console.log("RESULT: NOT_MEASURED — مفيش بطاقة جديدة أو متعدّلة في نطاق البوابة"); process.exit(0); }
if (problems.length) { console.log(`RESULT: FAIL — ${problems.length} بطاقة من ${scanned} بلا هوية مصدر مطابقة`); process.exit(1); }
console.log(`RESULT: OK — ${scanned} بطاقة متغيرة، كلها بهوية مصدر مطابقة · الدَين القديم: ${debtNoTitle} بلا عنوان من ${debtTitle + debtNoTitle + noCode}`);
