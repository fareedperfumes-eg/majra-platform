#!/usr/bin/env node
/* scripts/build-counts.mjs — أعداد المنصة، محسوبة من الملفات مرة واحدة.
 *
 * أي عدد بيوصف المنصة (سلاسل، حلقات، بطاقات، وحدات، أسئلة، عناوين، محاكاة، أقسام)
 * بيتحسب هنا من المصدر، ومحدش بيكتبه في شاشة. scripts/check-counts.mjs بيفشل
 * لو حد كتب عدد بالإيد أو لو الملف مش متزامن.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src", "data", "counts.json");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const readText = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

function walk(dir, test, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, test, out);
    else if (test(e.name)) out.push(p);
  }
  return out;
}

/** JSON مدفون في ملف .ts بصيغة `export const x = {...};` */
function buried(src, start) {
  const i = src.indexOf(start);
  if (i < 0) throw new Error(`مش لاقي ${start}`);
  const from = src.indexOf("{", i);
  let depth = 0;
  for (let k = from; k < src.length; k += 1) {
    if (src[k] === "{") depth += 1;
    else if (src[k] === "}") {
      depth -= 1;
      if (!depth) return JSON.parse(src.slice(from, k + 1));
    }
  }
  throw new Error(`قوس مش مقفول بعد ${start}`);
}

export function computeCounts() {
  /* السلاسل والحلقات */
  const seriesDirs = fs.readdirSync(path.join(ROOT, "content", "series"), { withFileTypes: true }).filter((e) => e.isDirectory());
  let episodes = 0;
  let written = 0;
  for (const d of seriesDirs) {
    const n = fs.readdirSync(path.join(ROOT, "content", "series", d.name)).filter((f) => /^e\d+\.json$/.test(f)).length;
    episodes += n;
    if (n) written += 1;
  }
  const released = readText("docs/videos-release.csv").trim().split(/\r?\n/).length - 1;

  /* الموسوعة */
  const cardFiles = walk(path.join(ROOT, "content", "encyclopedia"), (n) => n === "cards.json");
  let cards = 0;
  let words = 0;
  for (const f of cardFiles) {
    for (const c of JSON.parse(fs.readFileSync(f, "utf8")).cards ?? []) {
      /* نفس قاعدة build-encyclopedia: البطاقة المخفية أو المدموجة مش بتتخدم على المنصة. */
      if (c.hidden === true || c.merged_into) continue;
      cards += 1;
      words += `${c.title ?? ""} ${c.body ?? ""}`.split(/\s+/).filter(Boolean).length;
    }
  }

  /* المنهج والمسارات والأقسام */
  const cur = buried(readText("src/data/curriculum.ts"), "export const curriculum =");
  const tracks = (readText("src/data/tracks.ts").match(/^\s+id: "/gm) ?? []).length;
  const sections = (readText("src/data/nav.ts").match(/href: "/g) ?? []).length;
  const sims = (readText("src/data/sims.ts").match(/"slug": "/g) ?? []).length;

  /* تقسيم السلاسل على المجموعات — من حقل group في المنهج، مش مكتوب في شاشة.
     لو ظهرت مجموعة جديدة من غير تسمية، البناء بيفشل بدل ما الرقم يختفي. */
  const GROUP_LABEL = {
    "التأسيس والعلوم الهندسية الأساسية": "سلاسل تأسيسية وأساسية",
    "التخصصات المستقلة في المياه والري": "سلاسل تخصصية للمياه والري",
    "التنفيذ والبرامج والاحتراف": "سلاسل تنفيذ وإدارة وبرامج",
  };
  const groupCount = {};
  for (const s of cur.series) groupCount[s.group ?? ""] = (groupCount[s.group ?? ""] ?? 0) + 1;
  const unknown = Object.keys(groupCount).filter((g) => !(g in GROUP_LABEL));
  if (unknown.length) throw new Error(`مجموعة سلاسل من غير تسمية في counts: ${unknown.join(" · ")}`);
  const seriesGroups = Object.entries(GROUP_LABEL).map(([g, label]) => ({ label, n: groupCount[g] ?? 0 }));
  const groupSum = seriesGroups.reduce((a, x) => a + x.n, 0);
  if (groupSum !== cur.series.length) throw new Error(`مجموع المجموعات ${groupSum} ≠ عدد السلاسل ${cur.series.length}`);

  const exam = readJson("public/data/exam.json");
  const bank = readJson("public/data/bank.json");
  const shelf = readJson("public/data/shelf.json");

  return {
    generated_by: "scripts/build-counts.mjs",
    series: { curriculum: cur.series.length, written, episodes, episodesWithVideo: released },
    encyclopedia: { volumes: new Set(cardFiles.map((f) => f.split(path.sep).at(-3))).size, chapters: cardFiles.length, cards, words },
    curriculum: { levels: cur.levels.length, units: cur.series.reduce((a, s) => a + (s.units?.length ?? 0), 0), seriesGroups },
    tracks,
    sections,
    sims,
    exam: { questions: exam.count, bank: bank.count },
    shelf: { titles: shelf.count, shelves: shelf.specialties.length },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const json = `${JSON.stringify(computeCounts(), null, 1)}\n`;
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (cur !== json) {
      console.error("FAIL · src/data/counts.json مش متزامن — شغّل node scripts/build-counts.mjs");
      process.exit(1);
    }
    console.log("RESULT: OK — counts.json مطابق لإعادة الحساب");
  } else {
    fs.writeFileSync(OUT, json);
    const c = computeCounts();
    console.log(`✓ counts.json · ${c.series.curriculum} سلسلة منهج · ${c.series.episodes} حلقة · ${c.encyclopedia.cards} بطاقة · ${c.exam.questions}/${c.exam.bank} سؤال · ${c.shelf.titles} عنوان`);
  }
}
