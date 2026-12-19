#!/usr/bin/env node
/**
 * check-client-import-in-server — الصنف اللي كسر /account و/status:
 * ملف فيه "use client" بيصدّر قيمة (مش مكوّن)، ومكوّن سيرفر بيستوردها ويحقنها في نص.
 * النتيجة على الصفحة المبنية: رسالة خطأ React مكان الرقم، أو NaN.
 *
 * القاعدة: مكوّن بيتستورد ويتكتب <X .../> = سليم (React بيعمل حدوده بنفسه).
 *          قيمة (رقم/دالة/كائن) بتتستورد في ملف بلا "use client" = عيب.
 * الاستثناء الوحيد المسموح: `type X` (بيمسح وقت البناء).
 *
 * 0 = مفيش ولا حالة · 1 = فيه حالات (بتتطبع بالاسم) · 2 = مش قادر أقيس (src/ مش موجود)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
if (!fs.existsSync(SRC)) { console.log("NOT_MEASURED: src/ مش موجود"); process.exit(2); }

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
};
const files = walk(SRC);
const isClient = (p) => /^\s*["']use client["']/.test(fs.readFileSync(p, "utf8").slice(0, 300));
const client = new Set(files.filter(isClient));

const resolve = (spec, from) => {
  let base = null;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
  if (!base) return null;
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    const c = base + ext;
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
};

const bad = [];
let checked = 0;
for (const f of files) {
  if (client.has(f)) continue;
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)) {
    const target = resolve(m[2], f);
    if (!target || !client.has(target)) continue;
    checked++;
    const names = m[1].split(/\s*,\s*/).map((n) => n.trim()).filter(Boolean);
    for (const n of names) {
      const local = n.split(/\s+as\s+/).pop().trim();
      if (/^type\s/.test(n)) continue;                      // نوع فقط
      if (new RegExp("<" + local.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\s/>]").test(s)) continue; // مكوّن
      bad.push({ file: path.relative(ROOT, f), from: path.relative(ROOT, target), name: local });
    }
  }
}

console.log(`COVERAGE {"client_modules":${client.size},"server_to_client_imports":${checked},"violations":${bad.length}}`);
if (bad.length) {
  console.log(`✗ ${bad.length} قيمة معرّفة في ملف "use client" ومستوردة في مكوّن سيرفر:`);
  for (const b of bad) console.log(`  · ${b.name}  ←  ${b.from}  في  ${b.file}`);
  console.log("  الإصلاح: انقل الثابت لملف بلا \"use client\" (زي src/lib/local-constants.ts).");
  process.exit(1);
}
console.log(`RESULT: OK — صفر قيمة client مستوردة في مكوّن سيرفر (${checked} استيراد مفحوص)`);
