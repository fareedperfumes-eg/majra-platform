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
// فصول مجلدات الفيضان: من صفحة الفهرس المطبوعة، بعد التحقق من إزاحة الصفحة.
try {
  Object.assign(chapterIndex, JSON.parse(read("src/data/volume-chapters-floods.json")));
} catch (e) {
  console.warn("تخطي فهارس الفيضان", e.message.slice(0, 60));
}
const chaptersOf = (v) => (chapterIndex[v.id]?.length ? chapterIndex[v.id] : (v.chapters ?? []));

const volumes = fromTs("src/data/volumes.ts", "volumes");

// رابط القارئ بيستخدم معرّف القارئ (ports-1) مش معرّف المجلد (vol-ports-1).
const READERS = {};
try {
  const rs = read("src/data/readers.ts");
  const re = /id:\s*"([^"]+)"[\s\S]{0,200}?volumeId:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(rs))) READERS[m[2]] = m[1];
} catch (e) {
  console.warn("تخطي القرّاء", e.message.slice(0, 60));
}
const readUrl = (volumeId, page) => (READERS[volumeId] ? `/read/${READERS[volumeId]}/p/${page}/` : null);

if (Array.isArray(volumes)) {
  for (const v of volumes) {
    // مدخل المجلد بيفتح أول صفحة فيه في القارئ، وإلا صفحة موسوعته.
    add(
      v.title?.ar,
      `مجلد · ${v.series?.ar ?? ""}`,
      readUrl(v.id, 1) ?? `/library/${v.track ?? ""}/`,
      "مجلد",
      `${v.track ?? ""} ${v.series?.en ?? ""}`,
    );
    // وكل فصل مدخل لوحده، بيفتح صورة صفحته في القارئ.
    for (const c of chaptersOf(v)) {
      const url = readUrl(v.id, c.page);
      if (!url) continue;
      add(c.ar, `${v.title?.ar ?? ""} · الفصل ${c.n}`, url, "فصل", `${v.series?.ar ?? ""} ${v.track ?? ""}`);
    }
  }
}

const glossary = fromTs("src/data/glossary.ts", "glossary");
if (Array.isArray(glossary)) {
  for (const g of glossary) add(g.en, g.ar.join(" · "), "/glossary/", "مسرد", `${g.ar.join(" ")} ${(g.topics ?? []).map((t) => t.id).join(" ")}`);
}

// فهارس صفحات المجلدات: كلمات كل صفحة، والنتيجة بتفتح صورة الصفحة في القارئ.
// النص ده للبحث بس — مبيتعرضش كنص صفحة في أي مكان.
try {
  const dir = "content/search-index";
  if (fs.existsSync(path.join(ROOT, dir))) {
    let pageRows = 0;
    for (const f of fs.readdirSync(path.join(ROOT, dir))) {
      if (!f.endsWith(".jsonl")) continue;
      const volumeId = f.replace(/\.jsonl$/, "");
      const vol = (volumes ?? []).find((v) => v.id === volumeId);
      const readerId = READERS[volumeId];
      if (!vol || !readerId) {
        console.warn("فهرس مجلد بلا سجل أو بلا قارئ", volumeId);
        continue;
      }
      const lines = read(path.join(dir, f)).split("\n");
      for (const line of lines) {
        if (!line.trim()) continue;
        let row;
        try {
          row = JSON.parse(line);
        } catch {
          continue;
        }
        const page = Number(row.p);
        if (!page) continue;
        // الغلاف بلا رقم مطبوع: بنعرض رقم PDF. غير كده الرقم المطبوع زي ما هو من الملف.
        const shown = row.pp === null || row.pp === undefined ? page : Number(row.pp);
        pageRows++;
        items.push({
          title: `صفحة ${shown} · ${String(vol.title?.ar ?? "").slice(0, 60)}`,
          sub: `مجلد · ${vol.series?.ar ?? ""}`,
          url: `/read/${readerId}/p/${page}/`,
          kind: "صفحة",
          keys: String((row.kw ?? []).join(" ")).replace(NO_DIGITS, " ").replace(/\s+/g, " ").trim().slice(0, 400),
        });
      }
    }
    console.log("صفحات المجلدات المفهرسة:", pageRows);
  }
} catch (e) {
  console.warn("تخطي فهارس الصفحات", e.message.slice(0, 70));
}

try {
  const topics = JSON.parse(read("src/data/topics-index.json"));
  for (const t of topics) add(t.ar, `${t.track} · ${t.levels} مستويات · ${t.questions} سؤالًا`, `/topic/${t.id}/`, "موضوع", `${t.en} ${t.summary}`);
} catch (e) {
  console.warn("تخطي الموضوعات", e.message.slice(0, 60));
}

try {
  const refs = (JSON.parse(read("content/references.json")).items ?? []).filter(
    (r) => !(r.src ?? "").includes("prof-eng.net"),
  );
  for (const r of refs) add(r.t, `مادة · ${r.sp ?? ""} · ${r.ty ?? ""}`, "/references/", "مرجع", `${r.au ?? ""} ${r.host ?? ""} ${(r.tr ?? []).join(" ")}`);
} catch (e) {
  console.warn("تخطي المراجع", e.message.slice(0, 60));
}

// كل سؤال في بنك الأسئلة له مدخل بحث خاص به، والرابط بيفتح السؤال نفسه في الامتحان.
try {
  const exam = JSON.parse(read("public/data/exam.json")).items ?? [];
  let examRows = 0;
  for (const q of exam) {
    if (!q.i) continue;
    add(q.q || q.tt || q.t, `بنك الأسئلة · ${q.tt || q.t}`, `/exam/?q=${q.i}`, "امتحان",
      `${q.t} ${q.tt ?? ""} ${q.e ?? ""} ${(q.o ?? []).join(" ")} ${q.x ?? ""} ${q.tr ?? ""}`);
    examRows++;
  }
  console.log("أسئلة بنك الأسئلة المفهرسة:", examRows);
} catch (e) {
  console.warn("تخطي بنك الأسئلة", e.message.slice(0, 60));
}

// lessons.ts مكتوب TS خالص (مفاتيح بلا علامات اقتباس) — نستخرج الحقول بالنمط.
// الدروس غير المنشورة (published: false) مالهاش مسار في الموقع، فممنوع تدخل الفهرس:
// أي نتيجة بحث عليها كانت بترجع ٤٠٤.
try {
  const src = read("src/data/lessons.ts");
  const starts = [...src.matchAll(/slug:\s*"([^"]+)"/g)];
  let skipped = 0;
  for (let i = 0; i < starts.length; i++) {
    const seg = src.slice(starts[i].index, i + 1 < starts.length ? starts[i + 1].index : src.length);
    if (!/published:\s*true/.test(seg)) {
      skipped++;
      continue;
    }
    const slug = starts[i][1];
    const t = seg.match(/title:\s*"([^"]+)"/);
    const sm = seg.match(/summary:\s*"([^"]*)"/);
    add(t ? t[1] : slug, "درس", `/lessons/${slug}/`, "درس", sm ? sm[1] : "");
  }
  if (skipped) console.log(`دروس مستثناة من الفهرس (مسودة بلا صفحة): ${skipped}`);
} catch (e) {
  console.warn("تخطي الدروس", e.message.slice(0, 60));
}

fs.mkdirSync(path.join(ROOT, "public/data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "public/data/search.json"), JSON.stringify({ v: 1, count: items.length, items }));
const byKind = items.reduce((a, i) => ((a[i.kind] = (a[i.kind] || 0) + 1), a), {});
console.log("search index:", items.length, JSON.stringify(byKind));
