#!/usr/bin/env node
/**
 * scripts/build-search.mjs — يبني فهرس بحث واحد من كل محتوى المنصة.
 * المصادر: المنهج، المجلدات، المسرد، الموضوعات، المراجع، الدروس، بنك الأسئلة.
 * الناتج: public/data/search.json — بيحمّله المتصفح مرة واحدة، والبحث حقيقي عليه كله.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

/** يقرأ ثابتًا من ملف TS: يبدأ من بعد `export const NAME =` ويقفل القوس بالمطابقة. */
function fromTs(file, name) {
  try {
    const s = read(file);
    const at = s.indexOf(`export const ${name}`);
    if (at < 0) throw new Error("الثابت غير موجود");
    const eq = s.indexOf("=", at);
    let i = eq + 1;
    while (i < s.length && !"[{".includes(s[i])) i++;
    const open = s[i];
    const close = open === "[" ? "]" : "}";
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "[" || c === "{") depth++;
      else if (c === "]" || c === "}") {
        depth--;
        if (depth === 0) {
          // ملفات TS بتكتب المفاتيح بلا اقتباس (`id: "..."`) — نلفّها قبل التحليل.
          const body = s
            .slice(i, j + 1)
            .replace(/\/\/[^\n]*/g, "")
            .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
            .replace(/,(\s*[}\]])/g, "$1");
          return JSON.parse(body);
        }
      }
    }
    throw new Error("قوس غير مقفل");
  } catch (e) {
    console.warn("تخطي", file, e.message.slice(0, 70));
    return null;
  }
}

const items = [];
const NO_DIGITS = /[0-9\u0660-\u0669\u06f0-\u06f9]+/g;
const add = (title, sub, url, kind, keys = "") => {
  if (!title) return;
  // قاعدة الفهرس: مفيش أرقام فيه خالص — لا في العنوان ولا في المفاتيح.
  items.push({
    title: String(title).replace(NO_DIGITS, " ").replace(/\s+/g, " ").trim(),
    sub: sub ? String(sub).replace(NO_DIGITS, " ").replace(/\s+/g, " ").trim() : "",
    url,
    kind,
    keys: String(keys).replace(NO_DIGITS, " ").replace(/\s+/g, " ").trim().slice(0, 400),
  });
};

const curriculum = fromTs("src/data/curriculum.ts", "curriculum");
if (curriculum?.series) {
  for (const s of curriculum.series) {
    add(s.ar, `سلسلة ${s.n} · ${s.group ?? ""}`, "/curriculum/", "منهج", `${s.level ?? ""} ${(s.units ?? []).join(" ")} ${s.goal ?? ""}`);
  }
  for (const p of curriculum.paths ?? []) add(p.name, "مسار بداية", "/tracks/", "مسار", p.order ?? "");
}

// فصول المجلدات: من إشارات ملف الـPDF نفسه (scripts/build-volume-chapters.py)،
// وإلا من السجل اليدوي لو الإشارات مش موجودة.
let chapterIndex = {};
try {
  chapterIndex = JSON.parse(read("src/data/volume-chapters.json"));
} catch (e) {
  console.warn("تخطي فهارس المجلدات", e.message.slice(0, 60));
}
const chaptersOf = (v) => (chapterIndex[v.id]?.length ? chapterIndex[v.id] : (v.chapters ?? []));

const volumes = fromTs("src/data/volumes.ts", "volumes");
if (Array.isArray(volumes)) {
  for (const v of volumes) {
    // مدخل المجلد بيفتح أول صفحة فيه في القارئ.
    add(v.title?.ar, `مجلد · ${v.series?.ar ?? ""}`, `/read/${v.id}/p/1/`, "مجلد", `${v.track ?? ""} ${v.series?.en ?? ""}`);
    // وكل فصل مدخل لوحده، بيفتح صورة صفحته في القارئ.
    for (const c of chaptersOf(v)) {
      add(c.ar, `${v.title?.ar ?? ""} · الفصل ${c.n}`, `/read/${v.id}/p/${c.page}/`, "فصل", `${v.series?.ar ?? ""} ${v.track ?? ""}`);
    }
  }
}

const glossary = fromTs("src/data/glossary.ts", "glossary");
if (Array.isArray(glossary)) {
  for (const g of glossary) add(g.en, g.ar.join(" · "), "/glossary/", "مسرد", `${g.ar.join(" ")} ${(g.topics ?? []).map((t) => t.id).join(" ")}`);
}

try {
  const topics = JSON.parse(read("src/data/topics-index.json"));
  for (const t of topics) add(t.ar, `${t.track} · ${t.levels} مستويات · ${t.questions} سؤالًا`, `/topic/${t.id}/`, "موضوع", `${t.en} ${t.summary}`);
} catch (e) {
  console.warn("تخطي الموضوعات", e.message.slice(0, 60));
}

try {
  const refs = JSON.parse(read("content/references.json")).items ?? [];
  for (const r of refs) add(r.t, `مرجع · ${r.sp ?? ""} · ${r.ty ?? ""}`, "/references/", "مرجع", `${r.au ?? ""} ${r.host ?? ""} ${(r.tr ?? []).join(" ")}`);
} catch (e) {
  console.warn("تخطي المراجع", e.message.slice(0, 60));
}

try {
  const exam = JSON.parse(read("public/data/exam.json")).items ?? [];
  const seen = new Set();
  for (const q of exam) {
    if (seen.has(q.t)) continue;
    seen.add(q.t);
    add(q.tt || q.t, "بنك الأسئلة", "/exam/", "امتحان", `${q.t} ${q.q}`);
  }
} catch (e) {
  console.warn("تخطي بنك الأسئلة", e.message.slice(0, 60));
}

// lessons.ts مكتوب TS خالص (مفاتيح بلا علامات اقتباس) — نستخرج الحقول بالنمط.
try {
  const src = read("src/data/lessons.ts");
  const re = /slug:\s*"([^"]+)"[\s\S]*?title:\s*"([^"]+)"[\s\S]*?(?:summary:\s*"([^"]*)")?/g;
  let m;
  while ((m = re.exec(src))) add(m[2], "درس", `/lessons/${m[1]}/`, "درس", m[3] ?? "");
} catch (e) {
  console.warn("تخطي الدروس", e.message.slice(0, 60));
}

fs.mkdirSync(path.join(ROOT, "public/data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "public/data/search.json"), JSON.stringify({ v: 1, count: items.length, items }));
const byKind = items.reduce((a, i) => ((a[i.kind] = (a[i.kind] || 0) + 1), a), {});
console.log("search index:", items.length, JSON.stringify(byKind));
