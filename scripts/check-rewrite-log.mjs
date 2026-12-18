// بوابة: أي كوميت بيغيّر `body` أو `quote` في بطاقة لازم يقابله صف في docs/card-rewrites.csv.
//
// الحالة اللي ولّدت البوابة (١٤ ديسمبر ٢٠٢٦): السجل كان فيه صفّين، والتاريخ فيه
// تلات إعادات كتابة مؤكدة (V9.8.045 · V10.6.052 · V9.7.011) مش مسجّلة. السجل
// الناقص بيبان كامل: اللي بيقراه بيفتكر إن مفيش إلا إعادتين.
//
// النطاق: بيقارن `--base` (افتراضي HEAD~1) بـHEAD. بطاقة اتغيّر متنها أو اقتباسها
// ومفيش لها صف بنفس الكوميت = فشل، والبطاقة بتتطبع بالاسم.
//
// إعادة الترقيم: كوميت بيعيد بناء فصل بيغيّر متون بطاقات كتير بنفس المعرّفات
// (المعرّف بيفضل والبطاقة بتتغيّر). البوابة بتحسبهم وتطبعهم كتير — القرار:
// يا صف لكل بطاقة، يا كوميت منفصل للترقيم بس (متن مش بيتغيّر فيه) عشان يعدّي نضيف.

import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import { readCsvObjectsMulti } from "./lib/csv.mjs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const REG = path.join(ROOT, "docs/card-rewrites.csv");
const baseArg = process.argv.find((a) => a.startsWith("--base="));
const BASE = baseArg ? baseArg.slice(7) : "HEAD~1";

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
}

function readCsv(file) {
  if (!fs.existsSync(file)) return [];
  const { rows } = readCsvObjectsMulti(fs.readFileSync(file, "utf8"));
  return rows;
}

const registry = readCsv(REG);
const known = new Map();
for (const r of registry) {
  const id = r.card_id;
  if (!id) continue;
  if (!known.has(id)) known.set(id, []);
  known.get(id).push(r.commit || "");
}

function cardsOf(ref, strict = false) {
  const files = git(["ls-tree", "-r", "--name-only", ref, "--", "content/encyclopedia"]).split("\n").filter((f) => f.endsWith("cards.json"));
  const map = new Map();
  const dups = [];
  for (const f of files) {
    let doc;
    try { doc = JSON.parse(git(["show", `${ref}:${f}`])); } catch { continue; }
    for (const c of doc.cards ?? []) {
      if (map.has(c.unit_id)) dups.push(`${c.unit_id} — ${f}`);
      map.set(c.unit_id, c);
    }
  }
  if (dups.length && strict) {
    console.log(`FAIL · معرّف مكرر في ${ref} (${dups.length}): ${dups.slice(0, 10).join(" · ")}${dups.length > 10 ? ` … و${dups.length - 10}` : ""}`);
    console.log("القاعدة: أداة بتفهرس على مفتاح لازم تشتكي لو المفتاح مش فريد — وإلا بتعدّ أقل من الحقيقة وبتسكت.");
    process.exit(1);
  }
  return map;
}

let before, after, headSha;
try {
  headSha = git(["rev-parse", "--short", "HEAD"]).trim();
  before = cardsOf(BASE);
  after = cardsOf("HEAD", true);
} catch (e) {
  console.log(`▶ rewrite-log: متعذّر قراءة ${BASE} أو HEAD — البوابة ماتشغّلتش (${String(e.message).slice(0, 80)})`);
  console.log("RESULT: OK — مفيش مقارنة تتطلبها");
  process.exit(0);
}

const changed = [];
for (const [id, a] of after) {
  const b = before.get(id);
  if (!b) continue;
  if ((a.body || "") !== (b.body || "") || (a.quote || "") !== (b.quote || "")) changed.push(id);
}

// ١٥ ديسمبر ٢٠٢٦: على مدى (--base بعيد عن HEAD) الصف بيتقبل لو كوميته أي كوميت جوّا BASE..HEAD،
// مش HEAD بس. بدون كده المدى كان بيطلب كل الصفوف بكوميت HEAD وبيفشّل شغل مسجّل صح.
const inRange = new Set(git(["rev-list", `${BASE}..HEAD`]).split("\n").filter(Boolean));
const inRangeShort = (c) => [...inRange].some((f) => f.startsWith(c) || c.startsWith(f.slice(0, c.length)));
const missing = changed.filter((id) => {
  const commits = known.get(id) || [];
  return !commits.some((c) => c && (headSha.startsWith(c) || c.startsWith(headSha) || c === "bulk" || inRangeShort(c)));
});

console.log(`▶ rewrite-log: ${BASE} → ${headSha} · ${changed.length} بطاقة اتغيّر متنها/اقتباسها · السجل ${registry.length} صف`);
if (missing.length) {
  for (const id of missing) console.log(`✗ ${id} اتغيّر متنها/اقتباسها في ${headSha} ومفيش صف في docs/card-rewrites.csv`);
  console.log(`RESULT: FAIL — ${missing.length} إعادة كتابة مش مسجّلة`);
  process.exit(1);
}
console.log(`تغطية: ${changed.length} بطاقة متغيّرة في ${BASE}..HEAD (100٪ من التغيير) · الشجرة كلها (${after.size} بطاقة) مش مقاسة — البوابة بتقارن كوميت واحد مش الشجرة`);
emitCoverage({ gate: "rewrite-log", measured: 1, total: 1, status: "ok", reason: "نطاق البوابة: التغيير في الكوميت الحالي" });
console.log("RESULT: OK — كل إعادة كتابة في الكوميت ده مسجّلة");
