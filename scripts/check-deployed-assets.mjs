#!/usr/bin/env node
/**
 * scripts/check-deployed-assets.mjs — بوابة على المنشور، مش على الشجرة.
 *
 * بتحمّل صفحات الموقع الحي، وتاخد كل رابط `_next` **زي ما هو مكتوب** في الـHTML،
 * وتضربه. أي واحد مش ٢٠٠ = FAIL.
 *
 * السبب: ٨ ديسمبر — الموقع اتنشر ببناء من غير `NEXT_PUBLIC_BASE_PATH`، فكل روابط
 * `_next` (CSS وJS) اترسمت بلا بادئة ورجعت ٤٠٤. الصفحة كانت HTML عريان بلا تنسيق
 * وبلا تفاعل، وكل الفحوص في الشجرة كانت خضرا لأنها بتقرا `out/` مش اللي الويب بيرجّعه.
 *
 * القاعدة اللي البوابة دي بتحرسها: «حي» بيتقاس على الرابط اللي الصفحة بتطلبه فعلًا —
 * ممنوع تضيف البادئة بإيدك، لأن ده بيقيس رابط إنت مبنيه مش الرابط اللي الزائر بيطلبه.
 *
 * الاستخدام:
 *   node scripts/check-deployed-assets.mjs
 *   DEPLOY_BASE=https://example.com/sub DEPLOY_PAGES=/,/curriculum/ node scripts/check-deployed-assets.mjs
 */
import { parseCsvLine } from "./lib/csv.mjs";

const BASE = (process.env.DEPLOY_BASE || "https://fareedperfumes-eg.github.io/majra-platform").replace(/\/$/, "");
// قايمة صفحات مفصولة بفواصل من البيئة — بتتقري بقارئ CSV الموحّد (ممنوع split(","))
const PAGES = parseCsvLine(process.env.DEPLOY_PAGES || "/,/map/,/series/gw-s1-e4/,/curriculum/,/series/gw-s1-e1/")
  .map((s) => s.trim())
  .filter(Boolean);
const TIMEOUT_MS = Number(process.env.DEPLOY_TIMEOUT_MS || 20000);

const origin = new URL(BASE).origin;

async function get(url, method = "GET") {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { method, signal: ctrl.signal, redirect: "follow" });
    return { status: r.status, text: method === "HEAD" ? "" : await r.text() };
  } catch (e) {
    return { status: 0, text: "", error: String(e && e.message ? e.message : e) };
  } finally {
    clearTimeout(t);
  }
}

const problems = [];
let checked = 0;
const seen = new Set();

for (const page of PAGES) {
  const pageUrl = BASE + page;
  const res = await get(pageUrl);
  if (res.status !== 200) {
    problems.push(`صفحة ${page} → ${res.status}${res.error ? " (" + res.error + ")" : ""}`);
    continue;
  }
  const refs = [...res.text.matchAll(/(?:href|src)="([^"]*_next\/[^"]*)"/g)].map((m) => m[1]);
  const bare = refs.filter((u) => u.startsWith("/_next/"));
  if (bare.length) {
    problems.push(`صفحة ${page}: ${bare.length} رابط _next بلا بادئة (أول واحد: ${bare[0]})`);
  }
  const urls = [...new Set(refs.map((u) => new URL(u, pageUrl).href))];
  for (const u of urls) {
    if (seen.has(u)) continue;
    seen.add(u);
    const r = await get(u, "HEAD");
    checked += 1;
    if (r.status !== 200) problems.push(`${r.status || r.error}  ${u}`);
  }
  console.log(`${page}: ${refs.length} رابط _next · ${urls.length} فريد · بلا بادئة ${bare.length}`);
}

console.log(`\nراجعت ${checked} رابط _next على ${PAGES.length} صفحة من ${BASE}`);
if (problems.length) {
  console.error(`\n✗ FAIL (${problems.length}) — المنشور فيه أصول مش راجعة:`);
  for (const p of problems.slice(0, 30)) console.error(" -", p);
  if (problems.length > 30) console.error(` - … و${problems.length - 30} كمان`);
  process.exit(1);
}
console.log("RESULT: OK — كل روابط _next اللي الصفحات بتطلبها بترجع ٢٠٠");
