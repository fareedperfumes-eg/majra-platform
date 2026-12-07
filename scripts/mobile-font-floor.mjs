#!/usr/bin/env node
/**
 * أرضية خط الموبايل: مفيش نص تحت ١٤px على شاشة أقل من ٧٦٨px.
 *
 * بيقرأ الـCSS المولّد (out/_next/static/css)، بيطلّع كل قاعدة فيها font-size
 * أصغر من ١٤px، وبيكتب بلوك واحد في src/styles/globals.css بيغطيها كلها
 * جوه @media (max-width: 767px). الخط مش بيتغيّر على الديسكتوب.
 *
 * الاستخدام:
 *   node scripts/mobile-font-floor.mjs          # يكتب البلوك
 *   node scripts/mobile-font-floor.mjs --check   # يفشل لو البلوك قديم
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CSS_DIR = path.join(ROOT, "out/_next/static/css");
const GLOBALS = path.join(ROOT, "src/styles/globals.css");
const BEGIN = "/* BEGIN mobile-font-floor (مولّد بـscripts/mobile-font-floor.mjs) */";
const END = "/* END mobile-font-floor */";

/** استثناءات مقصودة: مش نص، دي حيل تخطيط جوه KaTeX. */
const SKIP = [/^\.katex\b/, /\.vlist/, /\.strut/, /\.pstrut/];

const FLOOR = 14;

function collect() {
  const files = fs.existsSync(CSS_DIR) ? fs.readdirSync(CSS_DIR).filter((f) => f.endsWith(".css")) : [];
  const hits = new Map();
  for (const f of files) {
    const css = fs.readFileSync(path.join(CSS_DIR, f), "utf8");
    const re = /([^{}@]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(css))) {
      const sel = m[1].trim();
      const body = m[2];
      const fm = body.match(/font-size:\s*([0-9.]+)(px|rem)/);
      if (!fm) continue;
      const px = fm[2] === "rem" ? parseFloat(fm[1]) * 16 : parseFloat(fm[1]);
      if (px >= FLOOR) continue;
      if (SKIP.some((r) => r.test(sel))) continue;
      const prev = hits.get(sel);
      if (!prev || px < prev) hits.set(sel, px);
    }
  }
  return { files, hits };
}

const { files, hits } = collect();
const selectors = [...hits.keys()].sort();

const block = [
  BEGIN,
  `/* ${selectors.length} قاعدة في ${files.length} ملف CSS — كلها بتترفع لـ${FLOOR}px على الموبايل بس. */`,
  "@media (max-width: 767px) {",
  "  " + selectors.join(",\n  ") + " {",
  `    font-size: ${FLOOR}px;`,
  "    line-height: 1.85;",
  "  }",
  "}",
  END,
].join("\n");

const current = fs.readFileSync(GLOBALS, "utf8");
const start = current.indexOf(BEGIN);
const end = current.indexOf(END);
const existing = start >= 0 && end > start ? current.slice(start, end + END.length) : "";

if (process.argv.includes("--check")) {
  if (existing !== block) {
    console.error(`✗ أرضية الخط قديمة: ${selectors.length} قاعدة في الـCSS مش مغطّية زي ما هي. شغّل node scripts/mobile-font-floor.mjs`);
    process.exit(1);
  }
  console.log(`✓ أرضية الخط محدّثة: ${selectors.length} قاعدة < ${FLOOR}px مغطّاة.`);
  process.exit(0);
}

const next = existing ? current.replace(existing, block) : current.trimEnd() + "\n\n" + block + "\n";
fs.writeFileSync(GLOBALS, next);
console.log(`أرضية الخط: ${selectors.length} قاعدة < ${FLOOR}px في ${files.length} ملف CSS.`);
for (const [sel, px] of [...hits.entries()].sort((a, b) => a[1] - b[1])) console.log(`  ${px}px  ${sel}`);
