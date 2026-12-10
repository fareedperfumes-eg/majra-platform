#!/usr/bin/env node
/**
 * scripts/build-courses.mjs — يبني src/data/courses.ts من بيانات موجودة، بلا أسماء مخترعة.
 *
 * المصادر:
 *   public/legacy/data/spine.js   المستويات السبعة عشر ومواضيع كل مستوى (من النسخة القديمة)
 *   src/data/curriculum.ts        السلاسل الأربع والعشرون: الوحدات والساعات والمتطلبات السابقة
 *   src/data/tracks.ts            المسارات الستة (01–06) بأسمائها ووصفها
 *   src/data/topics-index.json    عناوين الموضوعات الـ١٥٨
 *
 * القاعدة: لو رقم مش مطابق في المصادر، السكربت بيفشل. مفيش سلسلة ولا موضوع بيتخترع هنا.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

/* الساعات مش من المنهج المكتوب بإيد: بتيجي من src/data/hours.json المحسوب
   (فيديو مقيس + قراءة بطاقات + تمارين). سلسلة بلا مدى مقيس بتاخد صفر، مش رقم مخترع. */
const HOURS = JSON.parse(read("src/data/hours.json"));
const videoSecondsOf = (code) => {
  const s = HOURS.series[code];
  return s ? s.video_s : 0;
};
const quizSecondsOf = (code) => {
  const s = HOURS.series[code];
  return s ? s.quiz_s : 0;
};
const fail = (msg) => {
  console.error("✗", msg);
  process.exit(1);
};

/** JSON مدفون في ملف .js أو .ts بصيغة `window.X = {...}` أو `export const x = {...}` */
function buriedJson(src) {
  const i = src.indexOf("{");
  const j = src.lastIndexOf("}");
  if (i < 0 || j < 0) fail("مفيش كائن JSON في الملف");
  return JSON.parse(src.slice(i, j + 1));
}

const spine = buriedJson(read("public/legacy/data/spine.js"));
const curriculum = buriedJson(read("src/data/curriculum.ts"));
const topics = JSON.parse(read("src/data/topics-index.json"));

const topicById = new Map(topics.map((t) => [t.id, t]));

// ── ربط الوحدات بالموضوعات: ملف مُنسَّق يدويًا، والبناء بيتحقق منه ────────────
const unitLinks = JSON.parse(read("src/data/course-unit-links.json")).links;
const toolAxis = JSON.parse(read("src/data/tool-topics.json"));
for (const link of unitLinks) {
  if (!topicById.has(link.topicId)) fail(`ربط وحدة على موضوع مش موجود: ${link.topicId}`);
  const ser = curriculum.series.find((x) => x.n === link.series);
  if (!ser) fail(`ربط وحدة على سلسلة مش موجودة: ${link.series}`);
  if (!ser.units.includes(link.unit)) fail(`نص الوحدة مش مطابق في السلسلة ${link.series}: ${link.unit}`);
}
const linksBySeries = new Map();
for (const link of unitLinks) {
  if (!linksBySeries.has(link.series)) linksBySeries.set(link.series, new Map());
  linksBySeries.get(link.series).set(link.unit, link);
}
const seriesByN = new Map(curriculum.series.map((s) => [s.n, s]));

// ── المستويات: كل معرّف موضوع في spine لازم يكون موجود في فهرس الموضوعات ──────
for (const [lid, lv] of Object.entries(spine.levels)) {
  for (const tid of lv.topics ?? []) {
    if (!topicById.has(tid)) fail(`المستوى ${lid} بيشاور على موضوع مش في الفهرس: ${tid}`);
  }
}

// ── المسارات الستة: مستوياتها من spine، وسلاسلها من curriculum ───────────────
// المسارات 01–03 ليها مستويات أساسية في spine (C1, C2, C3) — أسماءها مطابقة.
// 04–06 مالهاش مستويات في spine لسه؛ سلاسلها من curriculum بأسماء مطابقة حرفيًا.
const specialtyLevels = Object.keys(spine.levels).filter((id) => !["C1", "C2", "C3"].includes(id));

const plan = [
  { id: "foundation", levelIds: ["C1"], seriesNums: ["00"] },
  { id: "university", levelIds: ["C2"], seriesNums: ["01", "02", "03", "04"] },
  { id: "professional", levelIds: ["C3", ...specialtyLevels], seriesNums: Array.from({ length: 15 }, (_, k) => String(5 + k).padStart(2, "0")) },
  { id: "software", levelIds: [], seriesNums: ["21"], toolAxis: true },
  { id: "site", levelIds: [], seriesNums: ["20"] },
  { id: "research", levelIds: [], seriesNums: ["22"] },
];

const tracks = read("src/data/tracks.ts");
const trackBlock = (id) => {
  if (id === "software-tools") {
    return {
      ar: toolAxis.track.ar,
      en: toolAxis.track.en,
      code: toolAxis.track.code,
      tagline: "الأدوات اللي الوحدات بتسميها، كل واحدة بموضوعها",
      description:
        "محور البرامج والأدوات: كل أداة مذكورة بالحرف في وحدات «البرامج والنمذجة الهندسية» ليها موضوع بنفس بنية موضوعات المنصة — وصف، ومستوى، ومتطلبات سابقة، والوحدة المرتبطة.",
    };
  }
  const i = tracks.indexOf(`id: "${id}"`);
  if (i < 0) fail(`المسار ${id} مش في tracks.ts`);
  const seg = tracks.slice(i, tracks.indexOf("},", i));
  const grab = (key) => {
    const m = seg.match(new RegExp(`${key}:\\s*\\n?\\s*"([^"]*)"`));
    return m ? m[1] : "";
  };
  return { ar: grab("nameAr"), en: grab("nameEn"), code: grab("code"), tagline: grab("tagline"), description: grab("description") };
};

const courses = plan.map((p) => {
  const t = trackBlock(p.id);
  if (!t.ar || !t.code) fail(`المسار ${p.id} ناقص اسم أو كود في tracks.ts`);

  const libraryTopics = p.id === "university"
    ? topics.filter((t) => t.id.startsWith("auth-")).map((t) => ({ id: t.id, ar: t.ar, linkable: true }))
    : [];
  const axisTopics = p.toolAxis
    ? toolAxis.topics.map((t) => {
        // كل أداة لازم يكون لها صفحة موضوع حقيقية — لو مش موجودة البناء يفشل.
        if (!fs.existsSync(path.join(ROOT, "content", "topics", `${t.id}.json`))) {
          fail(`موضوع الأداة ${t.id} ماله صفحة في content/topics`);
        }
        return { id: t.id, ar: t.ar, linkable: true };
      })
    : [];

  const levels = p.levelIds.map((lid) => {
    const lv = spine.levels[lid];
    if (!lv) fail(`المستوى ${lid} مش في spine.js`);
    return {
      id: lid,
      ar: lv.ar,
      en: lv.en,
      sub: lv.sub?.ar ?? "",
      topics: (lv.topics ?? []).map((tid) => ({ id: tid, ar: topicById.get(tid).ar, linkable: true })),
    };
  });
  if (libraryTopics.length) {
    levels.push({
      id: "LIB",
      ar: "فصول المكتبة المكتوبة",
      en: "Authored library chapters",
      sub: "فصول مكتوبة على المنصة تغطي وحدات مالهاش فصل في المكتبة، ومعلَّمة في صفحتها إنها مكتوبة مش منقولة.",
      topics: libraryTopics,
    });
  }
  if (axisTopics.length) {
    levels.push({
      id: "TOOLS",
      ar: toolAxis.track.ar,
      en: toolAxis.track.en,
      sub: "أدوات مذكورة بالحرف في وحدات سلسلة البرامج والنمذجة. لكل أداة موضوع بنفس بنية موضوعات المنصة.",
      topics: axisTopics,
    });
  }

  const series = p.seriesNums.map((n) => {
    const s = seriesByN.get(n);
    if (!s) fail(`السلسلة ${n} مش في curriculum.ts`);
    const linked = linksBySeries.get(s.n) ?? new Map();
    return {
      n: s.n,
      ar: s.ar,
      videoSeconds: videoSecondsOf(s.n),
      quizSeconds: quizSecondsOf(s.n),
      units: s.units.length,
      prereq: s.prereq,
      level: s.level,
      unitList: s.units.map((u) => {
        const l = linked.get(u);
        return l ? { t: u, topicId: l.topicId, why: l.why } : { t: u };
      }),
      linkedUnits: s.units.filter((u) => linked.has(u)).length,
    };
  });

  const videoSeconds = series.reduce((a, s) => a + s.videoSeconds, 0);
  const quizSeconds = series.reduce((a, s) => a + s.quizSeconds, 0);

  return {
    id: p.id,
    code: t.code,
    ar: t.ar,
    en: t.en,
    tagline: t.tagline,
    description: t.description,
    levels,
    series,
    videoSeconds,
    quizSeconds,
    units: series.reduce((a, s) => a + s.units, 0),
    linkedUnits: series.reduce((a, s) => a + s.linkedUnits, 0),
    topics: levels.reduce((a, l) => a + l.topics.length, 0),
  };
});

// ── فحوص التغطية: كل موضوع من ١٥٨ لازم يكون في كورس واحد بالضبط ──────────────
const assigned = new Map();
for (const c of courses) {
  for (const l of c.levels) {
    for (const tp of l.topics) {
      if (assigned.has(tp.id)) fail(`الموضوع ${tp.id} في كورسين: ${assigned.get(tp.id)} و${c.id}`);
      assigned.set(tp.id, c.id);
    }
  }
}
/* موضوعات مش في أي كورس: بتفضل صفحات مستقلة (src/app/topic/[id]) ومالهاش علاقة ببناء الكورسات.
   العدد بيتطبع وبيتصدّر في courses.ts عشان يفضل مقيس، ومش بيفشل البناء. */
const missing = topics.filter((t) => !assigned.has(t.id)).map((t) => t.id);

const totalUnits = curriculum.series.reduce((a, s) => a + s.units.length, 0);
const courseUnits = courses.reduce((a, c) => a + c.units, 0);

const header = `/* مولَّد آليًا — scripts/build-courses.mjs — لا يُعدَّل يدويًا.
   المصادر: public/legacy/data/spine.js (١٧ مستوى · ${assigned.size} موضوعًا في كورسات و${missing.length} موضوعًا مستقلًا) ·
   src/data/curriculum.ts (${curriculum.series.length} سلسلة، ${totalUnits} وحدة) ·
   src/data/tracks.ts (${courses.length} مسارات). */

export interface CourseTopic { id: string; ar: string; linkable?: boolean }
export interface CourseLevel { id: string; ar: string; en: string; sub: string; topics: CourseTopic[] }
export interface CourseUnit { t: string; topicId?: string; why?: string }
export interface CourseSeries { n: string; ar: string; videoSeconds: number; quizSeconds: number; units: number; prereq: string; level: string; unitList: CourseUnit[]; linkedUnits: number }
export interface Course {
  id: string;
  code: string;
  ar: string;
  en: string;
  tagline: string;
  description: string;
  levels: CourseLevel[];
  series: CourseSeries[];
  videoSeconds: number;
  quizSeconds: number;
  units: number;
  linkedUnits: number;
  topics: number;
}

/** مشروع التخرج: سلسلة واحدة بلا وحدات مسجّلة، فوق الستة. */
export const capstone = ${JSON.stringify(
  (() => {
    const s = seriesByN.get("23");
    return { n: s.n, ar: s.ar, units: s.units.length, videoSeconds: videoSecondsOf(s.n), quizSeconds: quizSecondsOf(s.n), prereq: s.prereq };
  })(),
  null,
  2
)} as const;

export const courses: Course[] = `;

const body =
  JSON.stringify(courses, null, 1) +
  ";\n\n/** موضوعات مالهاش كورس — صفحاتها مستقلة على /topic/<id> ومش بتتحسب في أي كورس. */\nexport const standaloneTopics = " +
  JSON.stringify(missing, null, 1) +
  " as const;\n";

fs.writeFileSync(path.join(ROOT, "src/data/courses.ts"), header + body, "utf8");

console.log(`✓ ${courses.length} كورسات · ${assigned.size} موضوعًا في كورسات · ${missing.length} موضوعًا مستقلًا (صفحة /topic/<id> بلا كورس) · ${courseUnits} وحدة في الكورسات من ${totalUnits}`);
for (const c of courses) {
  console.log(`  ${c.code} ${c.ar} — ${c.levels.length} مستوى · ${c.topics} موضوعًا · ${c.series.length} سلسلة · ${c.units} وحدة (${c.linkedUnits} مربوطة بموضوع) · ${Math.round(c.videoSeconds / 60)} دقيقة فيديو مقيس`);
}
