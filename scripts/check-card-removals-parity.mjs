// بوابة: بطاقة ليها صف في السجل ومش على القرص لازم يكون لها سطر إزالة معلن.
//
// الحالة اللي ولّدت البوابة (١٤ ديسمبر ٢٠٢٦): V11.9.010 (كود ٢٧٣ ص ٢٤) كانت
// موجودة في السجل وبعدين اختفت من الشجرة — لا سطر إزالة، ولا صف في السجل بيتكلم
// عنها، ورقمها C-1145 راح لبطاقة v13 في إعادة الترقيم. البطاقة اللي بتختفي من
// غير إعلان مش قابلة للتفريق عن عيب، فالفرق بين «اختفت» و«اتدمجت» لازم يكون سطر.
//
// الحكم هنا على C-0xxx وحده: الوحدة (unit_id) مش داخلة في الحكم، لأن آلاف
// البطاقات معرّفها الوحدة بس، وده تصميم مش نقص.
//
// المدى: السجل جزئي بطبيعته (مش كل بطاقة ليها رقم C)، فالفحص بيغطي الأرقام
// اللي في السجل بس. اللي مش في السجل مش بيتحاكم هنا.

import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const LEDGER = path.join(ROOT, "docs/card-id-ledger.csv");
const REMOVALS = path.join(ROOT, "docs/card-removals.md");
const REASSIGN = path.join(ROOT, "docs/card-id-reassignments.csv");
const SRC = path.join(ROOT, "content/encyclopedia");

function readCsv(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const head = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row = {};
    head.forEach((h, i) => (row[h] = (cells[i] ?? "").trim()));
    return row;
  });
}

const ledger = readCsv(LEDGER);
if (!ledger.length) {
  console.log("▶ card-removals-parity: السجل مش موجود أو فاضي — مفيش حكم");
  console.log("RESULT: OK — مفيش أرقام C-0xxx تتحاكم");
  process.exit(0);
}

// بطاقات على القرص
const onDisk = new Set();
const seenIn = new Map();
for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d))) {
  const vdir = path.join(SRC, v);
  for (const ch of fs.readdirSync(vdir)) {
    const f = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(f, "utf8"));
    } catch {
      continue;
    }
    for (const c of data.cards ?? []) {
      if (!c.unit_id) continue;
      onDisk.add(c.unit_id);
      seenIn.set(c.unit_id, `${v}/${ch}`);
    }
  }
}

// الإعلانات: سطر في card-removals.md أو صف في card-id-reassignments.csv
const removalsText = fs.existsSync(REMOVALS) ? fs.readFileSync(REMOVALS, "utf8") : "";
const reassign = readCsv(REASSIGN);
const reassignTo = new Map();
for (const r of reassign) {
  if (r.old_id && r.new_id) reassignTo.set(r.old_id, r.new_id);
}
const unitOf = new Map();
for (const r of ledger) if (r.card_id && r.unit_id) unitOf.set(r.card_id, r.unit_id);

// العذر الوحيد المقبول: سطر إزالة بينص على رقم C-0xxx نفسه، أو صف إعادة تعيين.
// الوحدة (unit_id) مش عذر: سطر إزالة قديم بيسمّي وحدة رجعت بعدين كان هيمسك
// اختفاء جديد لنفس الوحدة، وده بالظبط الغلط اللي البوابة بتمنعه.
function declared(cardId) {
  // إعادة التعيين عذر بس لو البطاقة عايشة بالرقم الجديد: الرقم اتنقل، مش البطاقة اختفت.
  const to = reassignTo.get(cardId);
  if (to && onDisk.has(unitOf.get(to) ?? "")) return "reassignment";
  if (!removalsText) return null;
  const re = new RegExp(`(^|[^A-Za-z0-9-])${cardId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^A-Za-z0-9-]|$)`);
  return re.test(removalsText) ? "removal-line" : null;
}

const bad = [];

// (أ) صف في السجل وبطاقته مش على القرص
let checked = 0;
for (const row of ledger) {
  const id = row.card_id;
  const unit = row.unit_id;
  if (!id || !/^C-\d{4}$/.test(id)) continue;
  checked += 1;
  if (unit && onDisk.has(unit)) continue;
  const why = declared(id);
  if (!why) bad.push(`${id} (${unit || "بلا وحدة"}) في السجل ومش على القرص ومفيش سطر إزالة`);
}

// (ب) رقم كان في السجل في كوميت سابق واختفى من السجل دلوقتي
let baseNote = "بلا أساس — اتحاد الفحص (أ) بس";
const baseArg = process.argv.find((a) => a.startsWith("--base="));
const base = baseArg ? baseArg.slice(7) : "HEAD~1";
try {
  const prev = execFileSync("git", ["show", `${base}:docs/card-id-ledger.csv`], { cwd: ROOT, encoding: "utf8" });
  const prevIds = prev
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .slice(1)
    .map((l) => parseCsvLine(l)[0]?.trim())
    .filter((x) => x && /^C-\d{4}$/.test(x));
  const now = new Set(ledger.map((r) => r.card_id));
  const vanished = prevIds.filter((id) => !now.has(id));
  for (const id of vanished) {
    if (!declared(id)) bad.push(`${id} كان في السجل على ${base} واختفى منه ومفيش سطر إزالة`);
  }
  baseNote = `${base} (${prevIds.length} رقم) · ${vanished.length} اختفوا`;
} catch {
  baseNote = `متعذّر قراءة السجل على ${base} — الفحص (ب) ماتشغّلش`;
}

console.log(`▶ card-removals-parity: ${checked} رقم في السجل · ${onDisk.size} بطاقة على القرص · ${baseNote}`);
if (bad.length) {
  for (const b of bad) console.log(`✗ ${b}`);
  console.log(`RESULT: FAIL — ${bad.length} بطاقة اختفت من غير سطر إزالة في docs/card-removals.md`);
  process.exit(1);
}
console.log("RESULT: OK — كل رقم في السجل ليه بطاقة أو ليه سطر إزالة");
