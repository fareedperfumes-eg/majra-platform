#!/usr/bin/env node
/**
 * scripts/check-nav-live.mjs — كل بند في القايمة الجانبية بيفتح صفحة ٢٠٠ على الرابط الحيّ.
 *
 * الخطوات:
 *   1) يقرأ المسارات من src/data/nav.ts (مصدر القايمة نفسه).
 *   2) يفتح الصفحة الرئيسية على الرابط الحيّ، ويستخرج روابط القايمة الجانبية من الـHTML المنشور.
 *   3) يقارنهم: أي بند في الكود مش ظاهر في الصفحة = فشل، وأي رابط في الصفحة مش في الكود = فشل.
 *   4) يطلب كل مسار بنفسه ويطبع كود الاستجابة لكل واحد. أي كود غير ٢٠٠ = فشل.
 *
 * التشغيل: node scripts/check-nav-live.mjs [رابط الموقع]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = (process.argv[2] || "https://fareedperfumes-eg.github.io/majra-platform").replace(/\/$/, "");

const navSrc = fs.readFileSync(path.join(ROOT, "src/data/nav.ts"), "utf8");
const items = [...navSrc.matchAll(/\{ id: "([^"]+)", label: "([^"]+)", href: "([^"]+)"/g)].map((m) => ({
  id: m[1],
  label: m[2],
  href: m[3],
}));

if (items.length === 0) {
  console.error("✗ مقدرتش أقرأ أي بند من nav.ts");
  process.exit(1);
}

const fails = [];
const get = async (url) => {
  const res = await fetch(url, { redirect: "follow", headers: { "cache-control": "no-cache" } });
  const body = await res.text();
  return { status: res.status, body };
};

// 1) القايمة الظاهرة فعلًا في الصفحة الرئيسية
const home = await get(`${SITE}/`);
if (home.status !== 200) fails.push(`الصفحة الرئيسية ${home.status}`);

const sideNav = home.body.match(/<nav aria-label="أقسام المنصة"[\s\S]*?<\/nav>/)?.[0] ?? "";
const liveHrefs = [...sideNav.matchAll(/href="([^"]+)"/g)]
  .map((m) => m[1].replace(/^https?:\/\/[^/]+/, ""))
  .map((h) => h.replace(/^\/majra-platform/, ""))
  .filter((h) => h.startsWith("/"));

const codeHrefs = items.map((i) => i.href);
for (const h of codeHrefs) if (!liveHrefs.includes(h)) fails.push(`البند ${h} في الكود ومش ظاهر في القايمة المنشورة`);
for (const h of liveHrefs) if (!codeHrefs.includes(h)) fails.push(`الرابط ${h} ظاهر في القايمة ومش في nav.ts`);

// 2) كل بند: كود الاستجابة
console.log(`القايمة الجانبية: ${liveHrefs.length} رابطًا ظاهرًا · ${items.length} بندًا في الكود\n`);
const rows = [];
for (const it of items) {
  const url = `${SITE}${it.href}`;
  let status = 0;
  let note = "";
  try {
    const r = await get(url);
    status = r.status;
    if (status === 200 && /<title>\s*404|الصفحة غير موجودة|404 — /.test(r.body)) note = "صفحة ٤٠٤ بمحتوى";
  } catch (e) {
    status = -1;
    note = e.message;
  }
  rows.push({ ...it, status, note });
  if (status !== 200 || note) fails.push(`${it.label} (${it.href}) → ${status} ${note}`);
}

const width = Math.max(...rows.map((r) => r.label.length));
for (const r of rows) {
  console.log(`${String(r.status).padStart(4)}  ${r.label.padEnd(width)}  ${r.href}${r.note ? "  ← " + r.note : ""}`);
}

if (fails.length) {
  console.error(`\n✗ ${fails.length} مشكلة:`);
  for (const f of fails) console.error("  -", f);
  process.exit(1);
}
console.log(`\n✓ ${rows.length} بندًا، كلهم ٢٠٠ على ${SITE}`);
