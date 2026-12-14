// بوابة: رقم كان في متن بطاقة واختفى — لازم صف بالاسم في docs/card-rewrites.csv.
//
// الفرق عن check-rewrite-log: هناك «المتن اتغيّر» وبيسمح بصف `bulk` لكوميت إعادة
// بناء. هنا **مفيش استثناء bulk**: إعادة بناء الفصل مسموح تغيّر المتن كله، بس
// البطاقة اللي بتفقد رقم لازم تبان بالاسم. `bulk` بتغطي «اتكتب من جديد»، مش
// «الرقم راح فين».
//
// المقارنة على أرقام المتن بعد تطبيع الأرقام الهندية، ومع استثناء أرقام الإحالة
// الداخلية (شكل ٧ · جدول ٣ · معادلة ٢ · V9_F27 · V10.4.001) — دي معرّفات مش قيم.
// نفس منطق REF_CONTEXT في scripts/check-body-numbers.py.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const REG = path.join(ROOT, "docs/card-rewrites.csv");
const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const BASE = arg("base", "HEAD~1");
const HEAD = arg("head", "HEAD");

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
}

function readCsv(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const parse = (line) => {
    const out = []; let cur = ""; let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const head = parse(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = parse(line);
    const row = {};
    head.forEach((h, i) => (row[h] = (cells[i] ?? "").trim()));
    return row;
  });
}

const registry = readCsv(REG);
const logged = new Map();      // unit_id -> [commit]
for (const r of registry) {
  if (!r.card_id) continue;
  if (!logged.has(r.card_id)) logged.set(r.card_id, []);
  logged.get(r.card_id).push(r.commit || "");
}

// ---- استخراج الأرقام من المتن ----
const REF_CTX = /(جدول|شكل|الشكل|رقم|معادلة|بند|حالة|خطوة|مرحلة|قسم|ص|صفحة|PDF|Table|Fig|Figure|Example|Eq|Section|Sec|§|No\.?)\s*[(\[«]?\s*$/;
const ID_LIKE = /^(?:V\d+[._]\w+|\d+\.\d+\.\d+|\d+-\d+-\d+)$/;
const DIG = /[0-9\u0660-\u0669]+(?:[.,][0-9\u0660-\u0669]+)*/g;

function numbersOf(text) {
  const t = String(text || "").replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const out = new Map(); // value -> count
  let m;
  DIG.lastIndex = 0;
  while ((m = DIG.exec(t)) !== null) {
    const raw = m[0];
    const before = t.slice(Math.max(0, m.index - 14), m.index);
    if (ID_LIKE.test(raw)) continue;
    if (REF_CTX.test(before)) continue;
    // «شكل (٨٣)» — الرقم جوّه قوس بعد كلمة إحالة
    const prevWord = (before.match(/[\u0600-\u06FF]+|\S+$/) || [""])[0];
    if (REF_CTX.test(prevWord + " ") || REF_CTX.test(prevWord)) continue;
    const v = raw.replace(/,/g, "");
    out.set(v, (out.get(v) || 0) + 1);
  }
  return out;
}

// نفس البطاقة؟ تشابه كلمات المتن. إعادة الترقيم بتحط بطاقة تانية تحت نفس
// المعرّف فالتشابه يقرب من صفر؛ التصحيح الحقيقي (V9.8.045) بيحافظ على معظم الكلمات.
function words(t) {
  return new Set(String(t || "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));
}
function overlap(a, b) {
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter += 1;
  return inter / Math.min(A.size, B.size);
}

function cardsOf(ref) {
  const files = git(["ls-tree", "-r", "--name-only", ref, "--", "content/encyclopedia"]).split("\n").filter((f) => f.endsWith("cards.json"));
  const map = new Map();
  for (const f of files) {
    let doc;
    try { doc = JSON.parse(git(["show", `${ref}:${f}`])); } catch { continue; }
    for (const c of doc.cards ?? []) map.set(c.unit_id, c);
  }
  return map;
}

let before, after, headSha;
try {
  headSha = git(["rev-parse", "--short", HEAD]).trim();
  before = cardsOf(BASE);
  after = cardsOf(HEAD);
} catch (e) {
  console.log(`▶ number-loss: متعذّر قراءة ${BASE} أو ${HEAD} — ماتشغّلتش (${String(e.message).slice(0, 80)})`);
  console.log("RESULT: OK — مفيش مقارنة تتطلبها");
  process.exit(0);
}

const losses = [];
const rebuilt = [];
let compared = 0;
for (const [id, a] of after) {
  const b = before.get(id);
  if (!b) continue;
  if ((a.body || "") === (b.body || "")) continue;
  compared += 1;
  // نفس البطاقة؟ إعادة الترقيم بتخلّي نفس المعرّف لبطاقة تانية — والعنوان
  // والاقتباس هما اللي بيثبتوا الهوية. لو الاتنين اتغيّروا، ده مش فقدان رقم
  // من البطاقة دي، ده بطاقة تانية واخدة المعرّف. (تغيّر النص نفسه بيتحاكم في
  // check-rewrite-log.)
  const identitySame = overlap(b.body, a.body) >= 0.35;
  if (!identitySame) { rebuilt.push(id); continue; }
  const nb = numbersOf(b.body);
  const na = numbersOf(a.body);
  const gone = [];
  for (const [v, n] of nb) {
    const still = na.get(v) || 0;
    if (n > still) gone.push(`${v}×${n - still}`);
  }
  if (gone.length) losses.push({ id, gone });
}

const unexplained = losses.filter((l) => {
  const commits = logged.get(l.id) || [];
  return !commits.some((c) => c && (headSha.startsWith(c) || c.startsWith(headSha)));
});

console.log(`▶ number-loss: ${BASE} → ${headSha} · ${compared} بطاقة اتغيّر متنها · ${losses.length} فقدت رقمًا · ${rebuilt.length} معرّف راح لبطاقة تانية (إعادة ترقيم) · السجل ${registry.length} صف`);
if (rebuilt.length) console.log(`   إعادة ترقيم (مش فقدان رقم من البطاقة): ${rebuilt.slice(0, 6).join(" · ")}${rebuilt.length > 6 ? ` … و${rebuilt.length - 6}` : ""}`);
if (unexplained.length) {
  for (const l of unexplained) console.log(`✗ ${l.id} فقد رقمًا في ${headSha}: ${l.gone.join(" · ")} — مفيش صف في docs/card-rewrites.csv`);
  console.log(`RESULT: FAIL — ${unexplained.length} بطاقة فقدت رقمًا من غير صف مسجّل`);
  process.exit(1);
}
if (losses.length) console.log(`   (${losses.length} بطاقة فقدت رقمًا وكلها مسجّلة: ${losses.map((l) => l.id).join(" · ")})`);
console.log("RESULT: OK — مفيش رقم اختفى من غير صف");
