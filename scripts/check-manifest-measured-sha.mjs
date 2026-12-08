// بوابة بصمة المانيفست مقابل الملف اللي اتقاس فعلاً.
// البوابة القديمة (check-manifest-fingerprint) بتطابق بالبصمة بين الجداول، وبتطلع OK
// على صف بصمته بتاعة وثيقة تانية — لأنها مش بتقارن صف المانيفست بالملف المقيس.
// القاعدة هنا: صف المانيفست بصمته لازم تكون من البصمات اللي اتقاست للملف.
//   متطابقة        → الصف بيوصف الملف اللي اتقاس.
//   مش متطابقة     → الصف بيوصف ملف تاني (أو نسخة تانية) — FAIL.
//   بلا قياس       → unverified، بيتعدّ في المقام ومش بيعدّي.
// وسقف مش حيطة: الدين القديم متسجّل في docs/manifest-sha-baseline.txt، والجديد = FAIL.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = process.cwd();
const SELF = "scripts/check-manifest-measured-sha.mjs";
const BASELINE = "docs/manifest-sha-baseline.txt";
const csv = (t) => t.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()).map((l) => {
  const o = []; let c = "", q = false;
  for (let i = 0; i < l.length; i++) { const ch = l[i];
    if (q) { if (ch === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { o.push(c); c = ""; } else c += ch; }
  o.push(c); return o;
});

const MAN = path.join(ROOT, "docs/library-manifest.csv");
if (!fs.existsSync(MAN)) notMeasured("check-manifest-measured-sha", "docs/library-manifest.csv مش موجود — مفيش صفوف تتقارن بالبصمات المقيسة");
const man = csv(fs.readFileSync(MAN, "utf8"));
const mh = man[0].map((x) => x.trim());
const mi = { code: mh.indexOf("code"), file: mh.indexOf("file"), sha: mh.indexOf("sha256"), pages: mh.indexOf("pages") };

// البصمات المقيسة: كل ملفات المدى والهوية اللي المكتبة سلّمتها، متسجّلة في الشجرة.
const measured = new Map();
const feed = fs.readdirSync(path.join(ROOT, "docs"))
  .filter((f) => /^(file-ranges|doc-identity)-.*\.csv$/.test(f)).sort();
for (const f of feed) {
  const rows = csv(fs.readFileSync(path.join(ROOT, "docs", f), "utf8"));
  const h = rows[0].map((x) => x.trim());
  const ic = h.indexOf("code");
  const is = h.indexOf("file_sha256") >= 0 ? h.indexOf("file_sha256") : h.indexOf("file_sha256_measured");
  if (ic < 0 || is < 0) continue;
  for (const r of rows.slice(1)) {
    const code = String(r[ic] || "").trim(), sha = String(r[is] || "").trim().toLowerCase();
    if (!code || !sha) continue;
    if (!measured.has(code)) measured.set(code, new Set());
    measured.get(code).add(sha);
  }
}

let ok = 0, noSha = 0, unverified = 0;
const mismatch = [];
for (const r of man.slice(1)) {
  const code = String(r[mi.code] || "").trim();
  if (!code) continue;
  const sha = String(r[mi.sha] || "").trim().toLowerCase();
  if (!sha) { noSha += 1; continue; }
  const set = measured.get(code);
  if (!set) { unverified += 1; continue; }
  if (set.has(sha)) ok += 1; else mismatch.push({ code, sha: sha.slice(0, 12), measured: [...set].map((x) => x.slice(0, 12)) });
}
if (!measured.size) notMeasured("check-manifest-measured-sha", "مفيش ولا ملف بصمات مقيسة في docs/ — كل صفوف المانيفست unverified، و«مطابق صفر» مش نتيجة");
const total = ok + unverified + mismatch.length + noSha;

const bfile = path.join(ROOT, BASELINE);
const base = fs.existsSync(bfile)
  ? fs.readFileSync(bfile, "utf8").split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"))
  : [];
const baseSet = new Set(base);
const fresh = mismatch.filter((m) => !baseSet.has(m.code));
const fixed = base.filter((c) => !mismatch.some((m) => m.code === c));
const HEAD = "# سقف الدين: صفوف مانيفست بصمتها مش من بصمات الملف المقيس.\n# مش متطابقة = الصف بيوصف ملف تاني أو نسخة تانية. البوابة بتفشّل أي صف جديد فوق السقف، وبتنزل بالرقم لما حد يصلّح.";

console.log(`▶ بوابة بصمة المانيفست مقابل المقيس · ${total} صف · مطابق ${ok} · مش متطابق ${mismatch.length} · بلا قياس ${unverified} · بلا بصمة ${noSha}`);
console.log(`  المقيس من ${feed.length} ملف: ${feed.join(" · ")} · أكواد ليها بصمة مقيسة: ${measured.size}`);
if (mismatch.length) console.log(`  المش متطابقة: ${mismatch.map((m) => `${m.code} (${m.sha} ≠ ${m.measured.join("/")})`).join(" · ")}`);

if (!base.length) {
  fs.writeFileSync(bfile, HEAD + "\n" + mismatch.map((m) => m.code).join("\n") + "\n");
  console.log(`OK · السقف اتأسس: ${mismatch.length} صف دين قديم · أي صف جديد فوقهم = FAIL`);
  console.log(`RESULT: OK (baseline-new ${mismatch.length}) (${SELF} on commit ${commit()} · checker ${sha()})`);
  process.exit(0);
}
if (fresh.length) {
  console.log(`FAIL · صف مانيفست بصمته مش من الملف المقيس: ${fresh.map((m) => m.code).join(" · ")}`);
  console.log(`  الصف بيوصف ملف تاني — البصمة هي اللي بتقول إن الصف والملف نفس الحاجة، والاسم مش دليل.`);
  console.log(`RESULT: FAIL (new ${fresh.length}) (${SELF} on commit ${commit()} · checker ${sha()})`);
  process.exit(1);
}
if (mismatch.length < base.length) {
  fs.writeFileSync(bfile, HEAD + "\n" + mismatch.map((m) => m.code).join("\n") + "\n");
  console.log(`OK · السقف نزل: ${base.length} → ${mismatch.length}${fixed.length ? ` (اتصلّح ${fixed.length}: ${fixed.join(" · ")})` : ""}`);
} else {
  console.log(`OK · مفيش صف جديد · الدين ${mismatch.length} زي السقف`);
}
console.log(`RESULT: OK (debt ${mismatch.length} · unverified ${unverified}) (${SELF} on commit ${commit()} · checker ${sha()})`);

function commit() { try { return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return "?"; } }
function sha() { try { return crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex"); } catch { return "?"; } }
