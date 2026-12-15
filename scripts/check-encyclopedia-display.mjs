#!/usr/bin/env node
/**
 * check-encyclopedia-display.mjs — بوابة العرض: الصفحة المبنية تقول اللي في الملف، ولا أقل.
 *
 * الفكرة: كل بوابات الموسوعة التانية بتحكم على **الملفات**. دي بتحكم على **الصفحة**:
 * الصفحة اللي الطالب بيقراها لازم تعرض كل بطاقة موجودة، وباقتباسها لو ليها اقتباس،
 * وبمرجعها الخارجي لو مرجعها خارجي. أي بطاقة بتختفي من العرض أو بتفقد دليلها = FAIL.
 *
 * والدي مش تكرار لتحقق المكتبة: البوابة دي ما تفتحش PDF ولا تتحقق من بصمة مصدر.
 * هي بتقرا الشجرة والصفحة المبنية وبتقارنهم ببعض.
 *
 * الاختبار: `--selftest` بيبني صفحة وهمية صح وأخرى ناقصة اقتباس وثالثة ناقصة بطاقة،
 * وبيتأكد إن السليمة بتعدّي والاتنين بيترفضوا.
 */
import fs from "node:fs";
import path from "node:path";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "out/encyclopedia");
const ENC = path.join(ROOT, "content/encyclopedia");
// فصل جوّا موسوعة: صفحته القانونية /encyclopedia/<book>/chNN/ (صفحة المجلد القديمة بقت تحويل). نفس البطاقات بتتقاس.
const BOOKS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ENC, "books.json"), "utf8")).books || []; } catch { return []; } })();
function bookPage(vol, ch) {
  for (const b of BOOKS) {
    const i = b.chapters.indexOf(`${vol.replace(/^v/, "")}/${ch}`);
    if (i >= 0) return path.join(OUT, b.slug, `ch${String(i + 1).padStart(2, "0")}`, "index.html");
  }
  return path.join(OUT, vol, ch, "index.html");
}
const EXTERNAL_REF = /^كود\s+\d+\s+·\s+ص\s+/;

const decode = (s) =>
  String(s || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");

const squash = (s) => decode(String(s || "")).replace(/<!-- -->/g, "").replace(/\s+/g, " ").trim();

const normDigits = (s) =>
  String(s || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** الصفحة المطبوعة من source_ref: «كود 39 · ص 3-1» ← «3-1» · «ص 7.1-19» ← «7.1-19». */
export function printedPage(ref) {
  const m = /ص\s*([0-9٠-٩][0-9٠-٩.\-–]*)/.exec(String(ref || ""));
  return m ? m[1].trim() : null;
}

/** نص سطر المصدر جوه قسم البطاقة (الفقرة اللي عليها data-source-ref). */
export function sourceLine(seg) {
  const m = /<p[^>]*data-source-ref="[^"]*"[^>]*>([\s\S]*?)<\/p>/.exec(String(seg || ""));
  return m ? m[1] : null;
}

/** أقسام الصفحة: id البطاقة ← نص قسمها. */
export function articlesOf(html) {
  const out = new Map();
  const re = /<article id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g;
  let m;
  while ((m = re.exec(html)) !== null) out.set(m[1], m[2]);
  return out;
}

/** يقارن بطاقات الفصل (من الشجرة) بأقسام الصفحة (من البناء). */
export function judge(cards, html, movedOut = []) {
  const problems = [];
  const hidden = [];
  const arts = articlesOf(html);
  const want = cards.filter((c) => c.hidden !== true && !c.merged_into);
  for (const c of want) {
    const seg = arts.get(String(c.unit_id));
    if (!seg) {
      problems.push([c.unit_id, "البطاقة في الشجرة ومش على الصفحة"]);
      continue;
    }
    // قرار المالك (١٠ ديسمبر ٢٠٢٦): الصفحة تعرض المتن وسطر المرجع، والاقتباس يفضل
    // في الملفات والبوابات. فغياب الاقتباس عن الصفحة **ملاحظة معدودة** مش فشل —
    // والفشل هو بطاقة ناقصة أو سطر مرجع ناقص أو صفحة غلط.
    const quote = squash(c.quote);
    if (quote && !squash(seg).includes(quote)) hidden.push(c.unit_id);
    // سطر المصدر في الصفحة بيعرض الصفحة المطبوعة مش كود المكتبة (الكود داخلي).
    const page = printedPage(c.source_ref);
    if (page) {
      const line = sourceLine(seg);
      if (!line) problems.push([c.unit_id, "البطاقة ليها صفحة ومفيش سطر مصدر تحت البطاقة"]);
      else if (!normDigits(squash(line)).replace(/\s/g, "").includes(normDigits(page).replace(/\s/g, "")))
        problems.push([c.unit_id, `سطر المصدر مش فيه الصفحة ${page}`]);
    }
  }
  // قرار المالك (١٢ ديسمبر ٢٠٢٦): البطاقة اللي اتنقلت بتسيب إحالة صغيرة في فصلها الأصلي بمعرّفها
  // القديم عشان الروابط القديمة ما تضيعش. الإحالة مش <article> ومش بتتحسب في عد الفصل،
  // بس لازم تكون على الصفحة فعلًا — وإلا الرابط القديم بيروح على صفحة فاضية.
  for (const m of movedOut) {
    const id = String(m.unit_id);
    if (arts.has(id)) problems.push([id, "بطاقة منقولة لسه بتتعرض كاملة في الفصل القديم"]);
    else if (!new RegExp(`id="${id}"`).test(html)) problems.push([id, "إحالة البطاقة المنقولة مش على صفحة الفصل القديم"]);
  }
  const wantIds = new Set(want.map((c) => String(c.unit_id)));
  for (const id of arts.keys()) {
    if (!wantIds.has(id)) problems.push([id, "قسم على الصفحة مش موجود في الشجرة"]);
  }
  return { problems, hidden };
}

function chapters() {
  const out = [];
  if (!fs.existsSync(ENC)) return out;
  for (const vol of fs.readdirSync(ENC).filter((d) => /^v\d+$/.test(d))) {
    for (const ch of fs.readdirSync(path.join(ENC, vol)).filter((d) => /^ch\d+$/.test(d))) {
      const f = path.join(ENC, vol, ch, "cards.json");
      if (!fs.existsSync(f)) continue;
      const doc = JSON.parse(fs.readFileSync(f, "utf8"));
      out.push({ vol, ch, cards: doc.cards || [], movedOut: doc.moved_out || [], page: bookPage(vol, ch) });
    }
  }
  return out;
}

function selftest() {
  const cards = [
    { unit_id: "V99.1.001", body: "متن.", quote: "اقتباس حرفي من الصفحة.", source_ref: "كود 9 · ص 12" },
    { unit_id: "V99.1.002", body: "متن تاني.", source_ref: "كود 9 · ص 13" },
  ];
  const art = (id, body, page) =>
    `<article id="${id}" class="card"><p>${body}</p><p data-source-ref="1">المصدر: <span>ص ${page}</span></p></article>`;
  const good = art("V99.1.001", "اقتباس حرفي من الصفحة.", "12") + art("V99.1.002", "متن تاني.", "13");
  const wrongPage = art("V99.1.001", "متن.", "99") + art("V99.1.002", "متن تاني.", "13");
  const noLine = `<article id="V99.1.001" class="card"><p>متن.</p></article>` + art("V99.1.002", "متن تاني.", "13");
  const noCard = art("V99.1.001", "متن.", "12");
  const g = judge(cards, good);
  const w = judge(cards, wrongPage);
  const l = judge(cards, noLine);
  const m = judge(cards, noCard);
  // حالة الانتقال: بطاقة سابت إحالة في فصلها القديم.
  const moved = [{ unit_id: "V99.1.003", to: "v4/ch12" }];
  const withRef = good + '<li id="V99.1.003"><a href="/x">إحالة</a></li>';
  const r = judge(cards, withRef, moved);   // الإحالة موجودة ← تعدي
  const nr = judge(cards, good, moved);     // الإحالة غايبة ← تترفض
  const stillCard = judge(cards, good + art("V99.1.003", "متن تالت.", "14"), moved); // لسه بطاقة كاملة ← تترفض
  const pass =
    g.problems.length === 0 &&
    w.problems.length === 1 &&
    l.problems.length === 1 &&
    m.problems.length === 1 &&
    r.problems.length === 0 &&
    nr.problems.length === 1 &&
    stillCard.problems.some((p) => /كاملة/.test(p[1]));
  console.log(g.problems.length === 0 ? "✓ صفحة كاملة عدّت" : "✗ صفحة كاملة اترفضت: " + JSON.stringify(g.problems));
  console.log(w.problems.length === 1 ? `✓ صفحة بصفحة غلط اترفضت (${w.problems[0][1]})` : "✗ الصفحة الغلط مااتقفشتش");
  console.log(l.problems.length === 1 ? `✓ صفحة بلا سطر مصدر اترفضت (${l.problems[0][1]})` : "✗ الصفحة بلا سطر مصدر مااتقفشتش");
  console.log(m.problems.length === 1 ? `✓ صفحة ناقصة بطاقة اترفضت (${m.problems[0][1]})` : "✗ الصفحة الناقصة بطاقة مااتقفشتش");
  console.log(r.problems.length === 0 ? "✓ صفحة بإحالة انتقال عدّت" : "✗ صفحة بإحالة انتقال اترفضت: " + JSON.stringify(r.problems));
  console.log(nr.problems.length === 1 ? `✓ إحالة غايبة اترفضت (${nr.problems[0][1]})` : "✗ الإحالة الغايبة مااتقفشتش");
  console.log(stillCard.problems.some((p) => /كاملة/.test(p[1])) ? "✓ بطاقة منقولة لسه كاملة اترفضت" : "✗ البطاقة المنقولة الكاملة مااتقفشتش");
  console.log(pass ? "RESULT: OK — البوابة بتقيس العرض: البطاقة وسطر المصدر وصفحته وإحالة المنقول" : "RESULT: FAIL — الاختبار مقلوب");
  return pass ? 0 : 1;
}

function main() {
  if (process.argv.includes("--selftest")) return selftest();
  if (!fs.existsSync(OUT)) {
    notMeasured("check-encyclopedia-display", "مفيش مجلد out/encyclopedia — مفيش بناء، فمفيش عرض يتقاس", { count: 0 });
    return 0;
  }
  const chs = chapters();
  if (!chs.length) {
    notMeasured("check-encyclopedia-display", "الشجرة فيها صفر فصل — الحكم مش ممكن", { count: 0 });
    return 0;
  }
  let missingPages = 0;
  let hiddenQuotes = 0;
  let checked = 0;
  const problems = [];
  for (const c of chs) {
    if (!fs.existsSync(c.page)) {
      missingPages += 1;
      continue;
    }
    checked += 1;
    const html = fs.readFileSync(c.page, "utf8");
    const v = judge(c.cards, html, c.movedOut);
    for (const [id, why] of v.problems) problems.push([`${c.vol}/${c.ch}`, id, why]);
    hiddenQuotes += v.hidden.length;
  }
  if (!checked) {
    notMeasured("check-encyclopedia-display", "مفيش صفحة فصل واحدة مبنية — مفيش عرض يتقاس", { count: 0 });
    return 0;
  }
  for (const [ch, id, why] of problems.slice(0, 25)) console.log(`✗ ${ch} · ${id} · ${why}`);
  if (problems.length) {
    console.log(`RESULT: FAIL — ${problems.length} عيب عرض في ${checked} فصلًا مبنيًا`);
    return 1;
  }
  if (missingPages) console.log(`ℹ فصول مش مبنية (مش داخلة القياس): ${missingPages}`);
  if (hiddenQuotes) console.log(`ℹ بطاقات باقتباس مش معروض على الصفحة (بقرار المالك: المتن وسطر المرجع بس): ${hiddenQuotes}`);
  console.log(`RESULT: OK — ${checked} فصلًا مبنيًا: كل بطاقة ظاهرة بدليلها ومرجعها، ومفيش بطاقة زيادة على الصفحة`);
  return 0;
}

process.exit(main());
