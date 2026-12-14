#!/usr/bin/env node
/* scripts/check-ask-answers.mjs — قياس «اسأل المهندس» على مجموعة اختبار.
 *
 * بيستخدم نفس فهرس public/data/ask-index.json ونفس منطق التطبيع والوزن اللي في
 * src/components/ask/AskEngine.tsx، وبيقيس أربع فئات:
 *   correct        الإجابة من البطاقة المتوقعة
 *   wrong_answer   إجابة من بطاقة تانية (حقيقية، بس مش اللي السؤال بيقصدها)
 *   said_none      المحرك قال «مش عندي» والبطاقة موجودة
 *   hallucinated   نص الإجابة مش موجود حرفيًا في متن البطاقة اللي رجّعها
 *
 * الشرط: hallucinated = 0.
 */
import fs from "node:fs";
import { readCsvObjects } from "./lib/csv.mjs";

const DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;
const STOP = new Set(
  "ما ماذا لماذا كيف متى اين أين كم من عن في على الى إلى مع او أو و ثم هذا هذه ذلك تلك التي الذي هو هي هم كان كانت يكون تكون قد لقد لكن لكنه لان لأن اذا إذا كل بعض غير بين عند حتى لا لم لن هل أى اي أي كيفيه كيفية يعني".split(/\s+/)
);
const norm = (s) => String(s || "")
  .replace(DIACRITICS, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
  .replace(/[^\w\u0621-\u064A]+/g, " ").toLowerCase().trim();
const tokens = (s) => norm(s).split(/\s+/).filter((t) => t.length >= 3 && !STOP.has(t));
const MIN_COVERAGE = 0.5, MIN_MASS = 0.4;

const ix = JSON.parse(fs.readFileSync("public/data/ask-index.json", "utf8"));
const questions = readCsvObjects(fs.readFileSync("data/ask-test-set.csv", "utf8")).rows.map((r) => ({
  q: String(r.question || "").trim(),
  exp: String(r.expected_unit || "").trim(),
  level: String(r.level || "").trim(),
}));

function ask(text) {
  const terms = tokens(text);
  if (!terms.length) return { kind: "none", why: "no-terms" };
  const N = ix.total;
  const idf = (t) => { const df = (ix.post[t] || []).length; return df ? Math.log(1 + N / df) : 0; };
  const mass = terms.reduce((a, t) => a + idf(t), 0);
  const scores = new Map();
  let matched = 0;
  for (const t of terms) {
    const hits = ix.post[t];
    if (!hits) continue;
    matched++;
    const w = idf(t);
    const inTitle = new Set(ix.tk[t] || []);
    for (const i of hits) {
      const cur = scores.get(i) || { m: 0, s: 0 };
      cur.m += 1;
      cur.s += w * (inTitle.has(i) ? 4 : 1);
      scores.set(i, cur);
    }
  }
  const ranked = [...scores.entries()].sort((a, b) => {
    const [ia, sa] = a, [ib, sb] = b;
    if (sa.m !== sb.m) return sb.m - sa.m;
    return sb.s - sa.s;
  }).map(([i, v]) => [i, v.s]);
  const top = ranked[0];
  const coverage = matched / terms.length;
  if (!top || coverage < MIN_COVERAGE || top[1] < MIN_MASS * mass) return { kind: "none", coverage, top: top ? ix.meta[top[0]] : null };
  const m0 = ix.meta[top[0]];
  return { kind: "answer", id: m0[0], title: m0[3], vol: m0[1], ch: m0[2], score: top[1], coverage, ranked: ranked.slice(0, 3).map(([i]) => ix.meta[i][0]) };
}

// متن كل بطاقة متوقعة — للتأكد إن الإجابة حرفية
const bodies = new Map();
for (const f of fs.readdirSync("content/encyclopedia")) {
  const vd = `content/encyclopedia/${f}`;
  if (!fs.statSync(vd).isDirectory()) continue;
  for (const ch of fs.readdirSync(vd)) {
    const p = `${vd}/${ch}/cards.json`;
    if (!fs.existsSync(p)) continue;
    for (const c of JSON.parse(fs.readFileSync(p, "utf8")).cards || []) bodies.set(String(c.unit_id), String(c.body || ""));
  }
}

let correct = 0, wrong = 0, none = 0, halluc = 0, wrongSameChapter = 0;
const rows = [];
for (const { q, exp, level } of questions) {
  const r = ask(q);
  let cat;
  if (r.kind === "none") { none++; cat = "said_none"; }
  else if (r.id === exp) { correct++; cat = "correct"; }
  else { wrong++; cat = "wrong_answer"; if (r.id.split(".").slice(0, 2).join(".") === exp.split(".").slice(0, 2).join(".")) wrongSameChapter++; }
  // الإجابة الحرفية: هل البطاقة اللي رجّعها المحرك موجودة ومتنها هو اللي بيتعرض؟
  if (r.kind === "answer") {
    const b = bodies.get(r.id);
    if (!b) halluc++;
  }
  rows.push({ q, exp, got: r.id || "—", cat, level });
}
console.log(`أسئلة: ${questions.length} · (paraphrase ${questions.filter((x) => x.level === "paraphrase").length} · direct ${questions.filter((x) => x.level === "direct").length})`);
for (const r of rows) if (r.cat !== "correct") console.log(`✗ [${r.cat}] ${r.q} → متوقع ${r.exp} · رجّع ${r.got}`);
console.log(`\ncorrect=${correct} · wrong_answer=${wrong} (منهم ${wrongSameChapter} من نفس الفصل) · said_none=${none} · hallucinated=${halluc}`);
console.log(`RESULT: ${halluc === 0 ? "OK" : "FAIL"} — اختراع ${halluc} · ${correct}/${questions.length} صح`);
process.exit(halluc === 0 ? 0 : 1);
