#!/usr/bin/env node
/* scripts/build-hours.mjs — وقت الدراسة على المنصة، محسوب من مكوّنات مقيسة.
 *
 * المشكلة اللي بيمنعها: «١٨٠–٢٤٠ ساعة» كانت رقم مكتوب بالإيد على ٢٤ سلسلة،
 * ومجموعه على الكورسات بيطلع ٢٣١٠–٣٢٠٠ ساعة. الرقم ده مش مسنود بأي حاجة مقيسة.
 *
 * المكوّنات التلاتة:
 *   ١) الفيديو: duration_s لكل حلقة — مقيسة من ملف الـmp4 نفسه.
 *   ٢) القراءة: كلمات بطاقات الموسوعة ÷ معدل قراءة معلن.
 *   ٣) التمارين: عدد أسئلة الحلقات × زمن سؤال معلن.
 *
 * المخرَج الوحيد: src/data/hours.json. مفيش رقم ساعات مكتوب بالإيد في أي مكان تاني،
 * وscripts/check-hours.mjs بيفشل لو حد كتب واحد.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src", "data", "hours.json");

/* ثوابت معلنة: معدل قراءة النثر الهندسي العربي، وزمن السؤال.
   القيمتين دول مش مقيسين على المنصة، فمكانهم هنا بس وبيتعرضوا على الصفحة كأساس الحساب. */
const READING_WPM = 150;
const QUIZ_SECONDS = 30;

const r1 = (x) => Math.round(x * 10) / 10;

function walk(dir, test, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, test, out);
    else if (test(e.name)) out.push(p);
  }
  return out;
}

export function computeHours() {
  /* ── الحلقات: فيديو مقيس + أسئلة ── */
  const seriesDir = path.join(ROOT, "content", "series");
  const series = {};
  for (const d of fs.readdirSync(seriesDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(seriesDir, d.name);
    const metaPath = path.join(dir, "series.json");
    if (!fs.existsSync(metaPath)) continue;
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    const eps = fs.readdirSync(dir).filter((f) => /^e\d+\.json$/.test(f));
    let video = 0;
    let quiz = 0;
    for (const f of eps) {
      const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      if (typeof ep.duration_s !== "number" || !(ep.duration_s > 0)) {
        throw new Error(`${ep.id}: مدة الفيديو المقيسة ناقصة (duration_s) — مفيش ساعات تتحسب من غيرها`);
      }
      video += ep.duration_s;
      quiz += (ep.quiz ?? []).length;
    }
    series[meta.code] = {
      id: d.name,
      episodes: eps.length,
      video_s: r1(video),
      quiz_n: quiz,
      quiz_s: quiz * QUIZ_SECONDS,
    };
  }

  /* ── الموسوعة: بطاقات منشورة وكلماتها ── */
  let cards = 0;
  let words = 0;
  for (const f of walk(path.join(ROOT, "content", "encyclopedia"), (n) => n === "cards.json")) {
    const d = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const c of d.cards ?? []) {
      /* نفس قاعدة build-encyclopedia: المخفية والمدموجة مش بتتخدم على المنصة. */
      if (c.hidden === true || c.merged_into) continue;
      cards += 1;
      words += `${c.title ?? ""} ${c.body ?? ""}`.split(/\s+/).filter(Boolean).length;
    }
  }
  const reading_s = r1((words / READING_WPM) * 60);

  const video_s = r1(Object.values(series).reduce((a, s) => a + s.video_s, 0));
  const quiz_n = Object.values(series).reduce((a, s) => a + s.quiz_n, 0);
  const quiz_s = quiz_n * QUIZ_SECONDS;

  const sorted = Object.fromEntries(Object.keys(series).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((k) => [k, series[k]]));

  return {
    generated_by: "scripts/build-hours.mjs",
    constants: {
      reading_wpm: READING_WPM,
      quiz_seconds: QUIZ_SECONDS,
      note: "معدل القراءة وزمن السؤال معلنين مش مقيسين. الفيديو مقيس من ملف الحلقة نفسه.",
    },
    series: sorted,
    platform: {
      episodes: Object.values(series).reduce((a, s) => a + s.episodes, 0),
      video_s,
      cards,
      words,
      reading_s,
      quiz_n,
      quiz_s,
      total_s: r1(video_s + reading_s + quiz_s),
    },
  };
}

const json = `${JSON.stringify(computeHours(), null, 1)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (cur !== json) {
      console.error("FAIL · src/data/hours.json مش متزامن مع المصادر — شغّل node scripts/build-hours.mjs");
      process.exit(1);
    }
    console.log("RESULT: OK — hours.json مطابق لإعادة الحساب من المصادر");
  } else {
    fs.writeFileSync(OUT, json);
    const p = computeHours().platform;
    console.log(`✓ hours.json · ${p.episodes} حلقة · ${p.cards} بطاقة · ${Math.round(p.video_s / 60)}د فيديو + ${Math.round(p.reading_s / 60)}د قراءة + ${Math.round(p.quiz_s / 60)}د تمارين = ${Math.round(p.total_s / 60)}د (${(p.total_s / 3600).toFixed(2)} ساعة)`);
  }
}
