#!/usr/bin/env node
/**
 * check-gate-coverage.mjs — سطر تغطية لكل بوابة، وحكم واحد من تلاتة.
 *
 * ليه: بوابة خضرا بتغطي ٥٩٪ أسوأ من بوابة حمرا — الحمرا بتخليك تشتغل،
 * والخضرا بتخليك تنام. البوابة اللي بتقيس جزء من نطاقها لازم تقول الجزء.
 *
 * الحكم: PASS = عدّت وغطّت نطاقها كامل · PARTIAL = عدّت بس التغطية أقل من ١٠٠٪
 *        FAIL = رفضت · NOT_MEASURED = مكتبتش تحكم.
 * ممنوع PASS لو التغطية أقل من ١٠٠٪.
 */
import { spawnSync } from "node:child_process";

const GATES = [
  { name: "rule-obligation", cmd: ["node", "scripts/check-rule-obligation-wording.mjs"], domain: "بطاقات الإلزام" },
  { name: "card-keys", cmd: ["node", "scripts/check-card-keys.mjs"], domain: "البطاقات" },
  { name: "unit-id-unique", cmd: ["node", "scripts/check-unit-id-unique.mjs"], domain: "البطاقات" },
  { name: "cards-index", cmd: ["node", "scripts/build-cards-index.mjs", "--check"], domain: "البطاقات" },
  { name: "card-ids", cmd: ["python3", "scripts/check-card-ids.py"], domain: "أرقام C-0xxx" },
  { name: "rewrite-log", cmd: ["node", "scripts/check-rewrite-log.mjs"], domain: "البطاقات المتغيّرة في الكوميت" },
  { name: "attribution-guard", cmd: ["node", "scripts/check-attribution-guard.mjs"], domain: "البطاقات" },
  { name: "visual-evidence", cmd: ["node", "scripts/check-visual-evidence-paths.mjs"], domain: "مسارات الأدلة البصرية" },
  { name: "offset-range", cmd: ["node", "scripts/check-offset-range.mjs"], domain: "صفوف الإزاحة" },
  { name: "quote-verbatim", cmd: ["python3", "scripts/check-quote-verbatim.py"], domain: "الاقتباسات" },
  { name: "encyclopedia", cmd: ["node", "scripts/check-encyclopedia.mjs"], domain: "الفصول" },
];

function coverageOf(name, out) {
  const num = (re) => { const m = out.match(re); return m ? m.map(Number) : null; };
  if (name === "offset-range") {
    const m = num(/مقاس\s+(\d+)\s+من\s+(\d+)/);
    if (m) return [m[1], m[2]];
  }
  if (name === "quote-verbatim") {
    const a = num(/اتقاس\s+(\d+)/), b = num(/مش قابل(?:ة)? للقياس\s+(\d+)/);
    if (a && b) return [a[1], a[1] + b[1]];
  }
  if (name === "card-ids") {
    // «السجل: 901 صف · الشجرة: 901 بطاقة برقم C-0xxx» — التغطية = المسجّل من الموجود
    const m = num(/السجل:\s*(\d+)\s*صف\s*·\s*الشجرة:\s*(\d+)/);
    if (m) return [m[1], m[2]];
  }
  if (name === "visual-evidence") {
    // «مسار موجود 1025 · مسار مفقود 0 · … · بلا مسار 0» — التغطية = الموجود + المفقود
    const a = num(/مسار موجود\s+(\d+)/), b = num(/مسار مفقود\s+(\d+)/);
    if (a && b) return [a[1], a[1] + b[1]];
  }
  if (name === "card-keys") {
    const m = num(/(\d+)\s+بطاقة في\s+(\d+)\s+ملف/);
    if (m) return [m[1], m[1]];
  }
  if (name === "attribution-guard") {
    const m = num(/اقتباس\+مرجع صفحة\s+(\d+)/);
    if (m) return null; // نطاقها كل البطاقات، والرقم ده مقياس نجاح مش تغطية
  }
  return null;
}

let pass = 0, partial = 0, fail = 0, nm = 0;
const debtOf = {};
const debtDeclared = {};
const lines = [];
for (const g of GATES) {
  const r = spawnSync(g.cmd[0], g.cmd.slice(1), { encoding: "utf8", timeout: 300000 });
  const out = `${r.stdout || ""}\n${r.stderr || ""}`;
  const resultLine = (out.match(/^RESULT:.*$/m) || [""])[0];
  const rc = r.status;
  // المصدر الأول: سطر COVERAGE المنظّم اللي البوابة بتطبعه (أرقام في حقول، مش جُمل).
  // لو مش موجود: NOT_MEASURED — مش ١٠٠٪. الحقل الغايب = مش مقاس.
  let cov = null, covStatus = null, covReason = "";
  const covLine = (out.split("\n").reverse().find((l) => l.startsWith("COVERAGE ")) || "").trim();
  if (covLine) {
    try {
      const j = JSON.parse(covLine.slice("COVERAGE ".length));
      covStatus = j.status || null;
      covReason = j.reason || "";
      if (Number.isFinite(j.measured) && Number.isFinite(j.total)) cov = [j.measured, j.total];
    } catch { cov = null; }
  }
  if (!cov) cov = coverageOf(g.name, out);

  // البوابة نفسها بتعلن حدود نطاقها: «مش مقاسة» أو «مش داخلة في نطاق» أو «الحكم يخص» → PARTIAL مش PASS
  // «الحكم يخص» أو «مش مقاسة» في سبب البوابة المنظّم = نطاق محدود → PARTIAL.
  // بنقرا السبب من الـJSON مش من الجملة، عشان الصياغة تتغير من غير ما الحكم يتغير.
  const selfLimited = /(مش مقاسة|الحكم يخص|نطاق محدود)/.test(covReason || "");
  let verdict;
  const prefix = (resultLine.match(/^RESULT:\s*(OK|FAIL|NOT_MEASURED)/) || [, ""])[1];
  // «مش قادر يقيس» ≠ «قِس وطلع فاشل». لو البوابة قالت not_measured في سطرها المنظّم،
  // الحكم NOT_MEASURED حتى لو خرجت بكود ١. الحقل الغايب أو المصدر الغايب = مش عارف، مش فشل.
  if (covStatus === "not_measured") verdict = "NOT_MEASURED";
  else if (rc === 1 || prefix === "FAIL") verdict = "FAIL";
  else if (rc === 2 || prefix === "NOT_MEASURED") verdict = "NOT_MEASURED";
  else if (covStatus === "not_measured") verdict = "NOT_MEASURED";
  else if (covStatus === "fail") verdict = "FAIL";
  else if (cov && cov[0] < cov[1]) verdict = "PARTIAL";
  else if (selfLimited) verdict = "PARTIAL";
  else if (!cov) verdict = "NOT_MEASURED";   // مفيش رقم تغطية مفهوم = مش مقاس، مش PASS
  else verdict = "PASS";
  if (verdict === "PASS") pass++;
  else if (verdict === "PARTIAL") partial++;
  else if (verdict === "FAIL") fail++;
  else nm++;
  // الدَين الظاهر: رقم مش مقاس أو محكوم على جزء — بيتطبع في سطر واحد آخر التقرير.
  // السبب: FAIL 0 بيتقرا «كله تمام»، والـ٨٤٦ صف اللي مش مقاسين بيختفوا وراه.
  {
    const dm =
      (g.name === "attribution-guard" && /الدَّين القائم\s+(\d+)/.exec(out)) ||
      (g.name === "offset-range" && /(\d+)\s*صف بلا إزاحة/.exec(out)) ||
      (g.name === "quote-verbatim" && /ناقص\s+(\d+)/.exec(out));
    if (dm) debtOf[g.name] = Number(dm[1]);
    if (g.name === "attribution-guard") {
      const dd = /إزالة معلنة بقرار ترخيص\s+(\d+)/.exec(out);
      if (dd) debtDeclared[g.name] = Number(dd[1]);
    }
  }
  const pct = cov ? Math.round((cov[0] / cov[1]) * 100) : 100;
  const covTxt = verdict === "NOT_MEASURED"
    ? `مش مقاس — ${g.domain}${cov ? ` (المتاح ${cov[0]} من ${cov[1]})` : ""}`
    : cov ? `اتقاس ${cov[0]} من ${cov[1]} (${pct}٪) من ${g.domain}` : `اتقاس كل ${g.domain} (100٪)`;
  lines.push(`· ${g.name}: ${verdict} · ${covTxt} · exit=${rc}`);
}
console.log("تغطية البوابات — كل بوابة بسطرها");
for (const l of lines) console.log(l);
// الدَين المفصول عن الإعلان: «إزالة معلنة بقرار ترخيص» مش دَين — هي إعلان.
// رقم بيجمع الاتنين بيخلي الشغل يبان أسوأ من حقيقته، واللي بيبان أسوأ من حقيقته
// بيخلي الناس تبطل تصدّق الرقم كله.
const attrAll = debtOf["attribution-guard"] ?? null;
const declaredRemoved = debtDeclared["attribution-guard"] ?? null;
const attrReal = attrAll !== null && declaredRemoved !== null ? attrAll - declaredRemoved : null;
const debt = {
  attribution: attrReal,
  "attribution-declared-removed": declaredRemoved,
  "offset-unrecorded": debtOf["offset-range"] ?? null,
  "quote-unverifiable": debtOf["quote-verbatim"] ?? null,
};
const realParts = [debt.attribution, debt["offset-unrecorded"], debt["quote-unverifiable"]];
const real = realParts.every((v) => typeof v === "number") ? realParts.reduce((a, b) => a + b, 0) : null;
const total = real !== null && typeof declaredRemoved === "number" ? real + declaredRemoved : null;
console.log(`DEBT ${JSON.stringify({ ...debt, real, declared: declaredRemoved, total })}`);
console.log(`RESULT: ${fail ? "FAIL" : partial || nm ? "PARTIAL" : "PASS"} — ${GATES.length} بوابة · PASS ${pass} · PARTIAL ${partial} · FAIL ${fail} · NOT_MEASURED ${nm}`);
if (real === null) {
  console.log("⚠️ رقم دَين مش مقروء — مش صفر. الحقل الغايب = مش عارف.");
  process.exit(3);
}
// ٠ = نجاح تام · ٣ = البوابات كلها عدّت بس فيه دَين معلن · ١ = فشل
process.exit(fail ? 1 : real > 0 ? 3 : 0);
