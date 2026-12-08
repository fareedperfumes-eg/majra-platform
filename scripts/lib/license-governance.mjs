// مسار الترخيص: ملف واحد حاكم + قاعدة طي واحدة + مقارنة واحدة.
// ممنوع أي ملف هنا يشارك اسمه مع مسار الإزاحات (page-offsets · range-*) — المسارين اتلخبطوا قبل كده.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { readCsvObjects } from "./csv.mjs";

// الملف الحاكم: نسخة مثبّتة جوه الريبو، وبصمتها هنا (المكان الوحيد اللي البناء بيقرا منه).
export const GOV_FILE = "docs/inventory-license-classes-2026-12-08.csv";
export const GOV_SHA256 = "d65e8795cb87f8fd32b2ca7608673633c0593d1bb15b5097cc0ead6ff92bdffb";
export const GOV_ROWS = 357;

// الأصناف اللي يُسمح بالمجاني عليها كما هي.
export const PUBLISH_SAFE = new Set(["public domain", "مفتوح (مجاني)", "CC-BY", "مملوك (عملنا)"]);

// لافتات المانيفست اللي بتدّعي إن المصدر مفتوح — دي اللي بوّابة ١٢ بتراقبها.
export const OPEN_CLAIM = /^(public-domain|public domain|free-license|free licence)/i;

// صف بلا صف في الحاكم: مش خطأ في المقارنة، لكنه تصنيف مش متحقَّق.
// سيبة false يعني البوابة تطبعه وبتعدّيه؛ true يعني تفشل. القرار لصاحب العمل.
export const FAIL_ON_MISSING_GOVERNING_ROW = false;

// تطبيع واحد لكل مقارنة ترخيص: النص الخام مش تصنيف.
// public-domain ≠ public domain في مقارنة نصية، والاتنين نفس الصنف.
const AR = {
  "محمي": "محمي", "مفتوح (مجاني)": "مفتوح (مجاني)", "محمي (استشهاد فقط)": "محمي (استشهاد فقط)",
  "غير مؤكد": "غير مؤكد", "مملوك (عملنا)": "مملوك (عملنا)", "غير متحقَّق (مفتوحش)": "غير متحقَّق (مفتوحش)",
};

// الأصناف المعروفة. أي صنف برّاها = FAIL في البوابة، مش تعدية ومش طمس.
export const KNOWN_CLASSES = new Set([
  "public domain", "مملوك (عملنا)", "مفتوح (مجاني)", "مسموح بشروط", "GNU-FDL",
  "CC-BY", "CC-BY-SA", "CC-BY-ND", "CC-BY-SA-ND", "CC-BY-NC", "CC-BY-NC-SA", "CC-BY-NC-ND",
  "محمي (استشهاد فقط)", "محمي", "غير مؤكد", "غير متحقَّق (مفتوحش)",
]);
// أسماء العرض في التقرير: الصنف اللي مش عربي بيتطبع باسمه المفهوم.
export const CLASS_LABEL = {
  "غير متحقَّق (مفتوحش)": "هوية غير مثبتة (الملف الرسمي رجع HTML)",
};
export function isKnownClass(v) { return KNOWN_CLASSES.has(String(v ?? "").trim()); }
export function normalizeClass(v) {
  const raw = String(v ?? "").trim();
  if (!raw) return "";
  if (AR[raw]) return AR[raw];
  // مسموح بشروط وGNU-FDL أصناف مستقلة: الاسم هو الدعوى، ومفيش طي على عيلة CC.
  if (raw === "مسموح بشروط") return "مسموح بشروط";
  if (/^gnu[- ]fdl$/i.test(raw) || /^gfdl$/i.test(raw)) return "GNU-FDL";
  const head = raw.split(/[(（]/)[0].trim().toLowerCase();
  // SA وND أصناف مستقلة: تطبيعهم لـCC-BY مش تطبيع، ده إسقاط التزام.
  if (/^cc[- ]by[- ]nc[- ]sa/.test(head)) return "CC-BY-NC-SA";
  if (/^cc[- ]by[- ]nc[- ]nd/.test(head)) return "CC-BY-NC-ND";
  if (/^cc[- ]by[- ]sa[- ]nd/.test(head)) return "CC-BY-SA-ND";
  if (/^cc[- ]by[- ]sa/.test(head)) return "CC-BY-SA";
  if (/^cc[- ]by[- ]nd/.test(head)) return "CC-BY-ND";
  if (/^cc[- ]by[- ]nc/.test(head)) return "CC-BY-NC";
  if (/^cc[- ]by/.test(head)) return "CC-BY";
  if (/^public[- ]domain/.test(head)) return "public domain";
  if (/^all[- ]rights[- ]reserved/.test(head)) return "محمي";
  if (/^free[- ]licen[cs]e/.test(head)) return "مفتوح (مجاني)";
  if (/^citation[- ]only/.test(head)) return "محمي (استشهاد فقط)";
  if (/حقوق محفوظة/.test(raw)) return "محمي";
  if (/استشهاد فقط/.test(raw)) return "محمي (استشهاد فقط)";
  if (/^reproduce-with-attribution/.test(head)) return "محمي";
  return raw;
}

export function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

// الحاكم فيه أكواد بعدة ملفات. القاعدة: طي بالكود مع الأشد تحفظًا، والتعارض الحقيقي = نفس الملف بصنفين.
// قاعدة الطي — حبيبة الملف (code, file) مش الكود وحده:
//  ١) كود واحد ممكن يكون عدة ملفات بأصناف مختلفة (كود 43 = ٣٦ ملف من Coastal Engineering Manual).
//     دي مش تعارض: بناخد **الأشد** على مستوى الكود، وبنطبع التفصيل.
//  ٢) نفس الملف بأكثر من صنف = تعارض حقيقي ⇒ البوابة تفشل. مفيش اختيار.
const RESTRICT = {
  "public domain": 0, "مملوك (عملنا)": 0, "GNU-FDL": 1, "مسموح بشروط": 2,
  "مفتوح (مجاني)": 1, "CC-BY": 1, "CC-BY-SA": 1, "CC-BY-ND": 1, "CC-BY-SA-ND": 1,
  "CC-BY-NC": 2, "CC-BY-NC-SA": 2, "CC-BY-NC-ND": 2,
  "غير مؤكد": 3, "غير متحقَّق (مفتوحش)": 3,
  "محمي (استشهاد فقط)": 4, "محمي": 5,
};
const restrict = (c) => (c in RESTRICT ? RESTRICT[c] : 3);

export function loadGovernance(root = process.cwd()) {
  const abs = path.join(root, GOV_FILE);
  const buf = fs.readFileSync(abs);
  const got = sha256(buf);
  const { rows } = readCsvObjects(buf.toString("utf8"));
  const byCode = new Map();
  const rawByCode = new Map();
  const mixed = new Map();      // code -> Map(class -> عدد الملفات)
  const conflicts = [];         // نفس (code, file) بأكثر من صنف
  const seenFile = new Map();   // (code|file) -> صنف
  let dupCodes = 0, dupRows = 0;
  const perCode = new Map();
  for (const r of rows) {
    const code = String(r.code || "").trim();
    if (!code) continue;
    const cls = String(r.license_class || "").trim();
    const file = String(r.file || "").trim();
    perCode.set(code, (perCode.get(code) || 0) + 1);
    const key = `${code}|${file}`;
    if (seenFile.has(key) && seenFile.get(key) !== cls) conflicts.push({ code, file, a: seenFile.get(key), b: cls });
    else seenFile.set(key, cls);
    if (!byCode.has(code)) { byCode.set(code, cls); rawByCode.set(code, String(r.license_raw || "").trim()); }
    else {
      dupRows += 1;
      if (restrict(cls) > restrict(byCode.get(code))) { byCode.set(code, cls); rawByCode.set(code, String(r.license_raw || "").trim()); }
    }
    if (!mixed.has(code)) mixed.set(code, new Map());
    mixed.get(code).set(cls, (mixed.get(code).get(cls) || 0) + 1);
  }
  for (const [code, n] of perCode) if (n > 1) dupCodes += 1;
  const mixedCodes = [...mixed].filter(([, m]) => m.size > 1).map(([code, m]) => ({ code, parts: Object.fromEntries(m), chosen: byCode.get(code) }));
  return { path: abs, sha: got, shaOk: got === GOV_SHA256, rows: rows.length, byCode, rawByCode, mixedCodes, conflicts, dupCodes, dupRows };
}

// مقارنة عمود license في المانيفست بالحاكم. ترجع الصفوف المختلفة فقط.
export function compareManifest(root = process.cwd(), gov = loadGovernance(root), text = null) {
  const raw = (text ?? fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8")).replace(/^\uFEFF/, "");
  const { rows } = readCsvObjects(raw);
  const out = { divergent: [], verbalOnly: [], missing: [], same: 0, total: rows.length };
  for (const r of rows) {
    const code = String(r.code || "").trim();
    if (!code) continue;
    const lic = String(r.license || "").trim();
    if (!gov.byCode.has(code)) { out.missing.push({ code, license: lic, evidence: String(r.license_evidence || "").trim() }); continue; }
    const g = gov.byCode.get(code);
    const mNorm = normalizeClass(lic), gNorm = normalizeClass(g);
    if (mNorm === gNorm) {
      if (lic !== g) out.verbalOnly.push({ code, manifest: lic, governing: g });
      else out.same += 1;
      continue;
    }
    out.divergent.push({ code, manifest: lic, governing: g, manifestClass: mNorm, governingClass: gNorm,
      evidence: String(r.license_evidence || "").trim(),
      openClaim: mNorm === "public domain" || mNorm === "مفتوح (مجاني)" });
  }
  return out;
}

// نص license_raw من الحاكم (زي reproduce-with-attribution) — بند ١٢ بيحتاجه.
export function governingRaw(code, root = process.cwd()) {
  try {
    if (!cached) cached = loadGovernance(root);
    return cached.rawByCode.get(String(code).trim()) ?? null;
  } catch { return null; }
}

// للبوابات التانية (بند ١٢): تصنيف الحاكم لكود، أو null لو مش موجود / الملف مش مقروء.
let cached = null;
export function governingClass(code, root = process.cwd()) {
  try {
    if (!cached) cached = loadGovernance(root);
    return cached.byCode.get(String(code).trim()) ?? null;
  } catch { return null; }
}
