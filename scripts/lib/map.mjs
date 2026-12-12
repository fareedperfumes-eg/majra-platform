// scripts/lib/map.mjs — خريطة المنصة: حساب واحد يقراه المولّد والبوابة.
// كل رقم هنا محسوب من ملفات المحتوى. مفيش رقم مكتوب بالإيد، ومفيش تقدير.
import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./csv.mjs";
import { computeCoverage } from "./coverage.mjs";
import { readReleaseMap } from "./videos.mjs";
import { execFileSync } from "node:child_process";

// الحالات كلها من قاعدتين: التغطية (scripts/lib/coverage.mjs) والفيديو (content/series).
// «مكتوبة» = مغطّاة بحلقة كاملة، نفس معنى الرقم اللي في /curriculum/.
export const STATES = {
  video: "مغطّاة بحلقة كاملة وفيها فيديو",
  text: "مغطّاة بحلقة كاملة بلا فيديو",
  source_not_held: "ليها حلقة ومصدرها مش عندنا",
  index_only: "في الفهرس بس (مفيش حلقة)",
  not_indexed: "في حلقة ومش في الفهرس",
};

// تاريخ التوليد لازم يبقى ثابت بين إعادات البناء، وإلا الملف المتكومت بيتعدّل كل بناء
// والشجرة مش بتفضل نضيفة. فبناخده من آخر كوميت لمس ملفات المدخلات، مش من الساعة.
// لو git مش متاح (نسخة بلا .git)، بنرجع لأحدث mtime في نفس الملفات.
function lastTouchedISO(ROOT, rels) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...rels], { cwd: ROOT, encoding: "utf8" }).trim();
    if (out) return out;
  } catch { /* مش مستودع git */ }
  let newest = 0;
  for (const rel of rels) {
    const abs = path.join(ROOT, rel);
    const stat = (p) => { try { return fs.statSync(p); } catch { return null; } };
    const st = stat(abs);
    if (!st) continue;
    if (st.isDirectory()) {
      const stack = [abs];
      while (stack.length) {
        const dir = stack.pop();
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const child = path.join(dir, e.name);
          if (e.isDirectory()) stack.push(child);
          else newest = Math.max(newest, stat(child) ? stat(child).mtimeMs : 0);
        }
      }
    } else newest = Math.max(newest, st.mtimeMs);
  }
  return new Date(newest || 0).toISOString();
}

export function computeMap(ROOT) {
  const seriesDir = path.join(ROOT, "content/series");
  const RELEASES = readReleaseMap(ROOT);
  // الفهرس = خطة المنهج: كل وحدة بكودها وعنوانها.
  const indexPath = path.join(ROOT, "docs/الوحدات-الناقصة.csv");
  const index = new Map();
  if (fs.existsSync(indexPath)) {
    const lines = fs.readFileSync(indexPath, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const head = parseCsvLine(lines.shift());
    const ci = head.indexOf("كود الوحدة");
    const ti = head.indexOf("العنوان");
    for (const l of lines) {
      const c = parseCsvLine(l);
      if (ci >= 0 && c[ci]) index.set(c[ci].trim(), (c[ti] ?? "").trim());
    }
  }

  const cov = computeCoverage(ROOT);
  const families = [];
  const unitState = new Map(); // code -> {state, series, ep, title}
  let episodes = 0;
  let episodesWithVideo = 0;
  for (const s of fs.readdirSync(seriesDir).sort()) {
    const dir = path.join(seriesDir, s);
    if (!fs.statSync(dir).isDirectory()) continue;
    const metaPath = path.join(dir, "series.json");
    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : { id: s };
    const fam = { id: meta.id || s, code: String(meta.code || ""), title: meta.title?.ar || meta.id || s, eps: 0, units: [], videoEps: [] };
    for (const f of fs.readdirSync(dir).filter((x) => /^e\d+\.json$/.test(x)).sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)))) {
      episodes++;
      fam.eps++;
      const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      const epVideo = RELEASES.get(`${s}/${f.replace(/\.json$/, "")}`) || "";
      if (epVideo) {
        episodesWithVideo++;
        // الحلقة نفسها بتتعرض كرابط لصفحتها — الرقم اللي فوق لازم يوصل للحاجة اللي بيعدها.
        fam.videoEps.push({ id: ep.id || `${s}-e${ep.n}`, n: ep.n ?? f.replace(/\D/g, ""), title: typeof ep.title === "string" ? ep.title : (ep.title?.ar || ep.title?.en || ""), units: (ep.units ?? []).map((u) => (typeof u === "string" ? u : u.code)).filter(Boolean).length });
      }
      for (const u of ep.units ?? []) {
        const code = typeof u === "string" ? u : u.code;
        if (!code) continue;
        const state = epVideo ? "video" : "text";
        const prev = unitState.get(code);
        // الوحدة ممكن تكون في أكتر من حلقة: الفيديو بيكسب، وبعده الحلقة الأقدم.
        if (!prev || (state === "video" && prev.state !== "video")) {
          unitState.set(code, { state, series: fam.id, ep: ep.n ?? f.replace(/\D/g, ""), title: (typeof u === "object" && u.title) || "" });
        }
      }
    }
    families.push(fam);
  }

  // الخلايا: كل وحدة في الفهرس، وحالتها من الحلقات. وأي وحدة في حلقة ومش في الفهرس تتسجّل كذلك.
  const codeToFamily = new Map(families.map((f) => [f.code, f.id]));
  const byFamily = new Map(families.map((f) => [f.id, []]));
  const stateOf = (code, hit) => {
    if (cov.partSourceNotHeld.has(code)) return "source_not_held";
    if (!cov.covered.has(code)) return "index_only";
    return hit && hit.state === "video" ? "video" : "text";
  };
  for (const [code, title] of index) {
    const hit = unitState.get(code);
    const fam = hit ? hit.series : codeToFamily.get(code.slice(0, 2)) ?? code.slice(0, 2);
    const row = { code, title: title || hit?.title || "", state: stateOf(code, hit), ep: hit?.ep ?? null };
    if (!byFamily.has(fam)) byFamily.set(fam, []);
    byFamily.get(fam).push(row);
  }
  const indexedCodes = new Set(index.keys());
  for (const [code, hit] of unitState) {
    if (indexedCodes.has(code)) continue;
    const row = { code, title: hit.title, state: "not_indexed", ep: hit.ep };
    if (!byFamily.has(hit.series)) byFamily.set(hit.series, []);
    byFamily.get(hit.series).push(row);
  }
  for (const fam of families) fam.units = (byFamily.get(fam.id) ?? []).sort((a, b) => a.code.localeCompare(b.code));
  for (const [famId, rows] of byFamily) {
    if (!families.some((f) => f.id === famId)) families.push({ id: famId, title: famId, eps: 0, units: rows.sort((a, b) => a.code.localeCompare(b.code)) });
  }
  families.sort((a, b) => a.id.localeCompare(b.id));

  const cardsPath = path.join(ROOT, "public/data/cards-index.json");
  const cards = fs.existsSync(cardsPath) ? JSON.parse(fs.readFileSync(cardsPath, "utf8")) : { total: 0 };

  const all = families.flatMap((f) => f.units);
  const count = (st) => all.filter((u) => u.state === st).length;
  const chapterPages = fs.existsSync(path.join(ROOT, "content/encyclopedia"))
    ? fs.readdirSync(path.join(ROOT, "content/encyclopedia")).reduce((a, v) => {
        const p = path.join(ROOT, "content/encyclopedia", v);
        return a + (fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((c) => fs.statSync(path.join(p, c)).isDirectory()).length : 0);
      }, 0)
    : 0;

  return {
    generated_from: ["content/series/*/series.json", "content/series/*/e*.json", "docs/الوحدات-الناقصة.csv", "public/data/cards-index.json", "content/encyclopedia/*/*/cards.json"],
    generated_by: "scripts/build-map.mjs",
    // ثابت: آخر كوميت لمس المدخلات، مش ساعة البناء.
    generated_at: lastTouchedISO(ROOT, ["content/series", "content/encyclopedia", "docs/الوحدات-الناقصة.csv", "public/data/cards-index.json"]),
    totals: {
      families: families.length,
      index_units: index.size,
      written_units: cov.covered.size,
      // الرقم اللي /series/ بتنشره: حلقات عليها فيديو. الوحدات اللي عليها فيديو رقم تاني، وميتعرضش كرقم رئيسي.
      units_with_video: episodesWithVideo,
      cards: cards.total ?? 0,
      live_links: episodes + index.size + chapterPages,
      episodes,
      chapter_pages: chapterPages,
      not_indexed: count("not_indexed"),
      index_only: count("index_only"),
      source_not_held: cov.partSourceNotHeld.size,
      units_in_episodes: unitState.size,
    },
    states: STATES,
    families,
  };
}
