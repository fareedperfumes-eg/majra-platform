/**
 * resolveAccess — حسم الوصول لوحدة، نقي بلا قاعدة بيانات، عشان يُختبر ويُستخدم
 * في /api/unit/[id] وفي /admin/access (تاب «شوف بعين طالب»).
 *
 * قاعدة الحسم:
 *  1) نمشي من الوحدة لفوق: unit → level → series → track. أول مستوى يطلع نتيجة هو اللي يحكم.
 *  2) جوه نفس المستوى: قاعدة المستخدم تغلب المجموعة، والمجموعة تغلب «كل الناس».
 *  3) لو نفس الأخصومة: locked/paid تغلب open، وبعدها الأحدث created_at.
 *  4) مفيش أي قاعدة → open.
 *
 * الاستخدام:
 *   node backend/resolve-access.mjs          # بيشغّل الاختبارات
 */

const TARGET_ORDER = ["unit", "level", "series", "track"];
const AUDIENCE_RANK = { user: 3, group: 2, all: 1 };
const STATE_RANK = { open: 0, locked: 1, paid: 1 };

function activeNow(rule, now) {
  if (rule.starts_at && new Date(rule.starts_at) > now) return false;
  if (rule.ends_at && new Date(rule.ends_at) <= now) return false;
  return true;
}

function matchesAudience(rule, user) {
  if (rule.audience_type === "all") return true;
  if (!user) return false;
  if (rule.audience_type === "user") return String(rule.audience_id) === String(user.id);
  if (rule.audience_type === "group") {
    return (user.groupIds ?? []).map(String).includes(String(rule.audience_id));
  }
  return false;
}

/**
 * @param {object} args
 * @param {Array} args.rules   صفوف access_rules
 * @param {object|null} args.user  { id, groupIds: string[] } أو null للزائر
 * @param {Array<{type:string,id:string}>} args.ancestors  من الوحدة لفوق
 * @param {Date} [args.now]
 * @returns {{state:'open'|'locked'|'paid', rule:object|null, reason:string}}
 */
export function resolveAccess({ rules = [], user = null, ancestors = [], now = new Date() }) {
  for (const type of TARGET_ORDER) {
    const ancestor = ancestors.find((a) => a.type === type && a.id != null);
    if (!ancestor) continue;
    const candidates = rules.filter(
      (r) =>
        r.target_type === type &&
        String(r.target_id) === String(ancestor.id) &&
        activeNow(r, now) &&
        matchesAudience(r, user)
    );
    if (!candidates.length) continue;
    candidates.sort((a, b) => {
      const aud = (AUDIENCE_RANK[b.audience_type] ?? 0) - (AUDIENCE_RANK[a.audience_type] ?? 0);
      if (aud) return aud;
      const st = (STATE_RANK[b.state] ?? 0) - (STATE_RANK[a.state] ?? 0);
      if (st) return st;
      return new Date(b.created_at ?? 0) - new Date(a.created_at ?? 0);
    });
    const winner = candidates[0];
    return {
      state: winner.state,
      rule: winner,
      reason: `قاعدة ${winner.state} على ${type} ${ancestor.id} لمستوى «${winner.audience_type}»`,
    };
  }
  return { state: "open", rule: null, reason: "مفيش أي قاعدة — مفتوح افتراضيًا" };
}

/** شرط التقدم: بيرجع null لو مسموح، أو سبب المنع بالعربي. */
export function progressBlock({ requirement, levelProgress, certificate }) {
  if (!requirement) return null;
  const p = levelProgress ?? {};
  if (p.totalUnits > 0 && p.completedUnits < p.totalUnits) {
    return `لسه ما خلصتش المستوى الأول: خلّصت ${p.completedUnits} من ${p.totalUnits} وحدة.`;
  }
  const score = p.score ?? 0;
  if (score < requirement.min_score) {
    return `درجتك في اختبار المستوى ${score}٪ والمطلوب ${requirement.min_score}٪ على الأقل.`;
  }
  if (requirement.require_certificate && !certificate) {
    return "الشهادة لسه ما اتصدرتش.";
  }
  return null;
}

// ── اختبارات سريعة
if (process.argv[1] && process.argv[1].endsWith("resolve-access.mjs")) {
  const assert = (cond, label) => {
    console.log((cond ? "✓ " : "✗ ") + label);
    if (!cond) process.exitCode = 1;
  };
  const now = new Date("2026-12-07T12:00:00Z");
  const ancestors = [
    { type: "unit", id: "14-10" },
    { type: "level", id: "hs-s1-l2" },
    { type: "series", id: "hs-s1" },
    { type: "track", id: "professional" },
  ];
  const rules = [
    { id: "r1", target_type: "track", target_id: "professional", audience_type: "all", state: "open", created_at: "2026-01-01" },
    { id: "r2", target_type: "series", target_id: "hs-s1", audience_type: "all", state: "locked", created_at: "2026-01-02" },
    { id: "r3", target_type: "series", target_id: "hs-s1", audience_type: "user", audience_id: "u1", state: "open", created_at: "2026-01-03" },
    { id: "r4", target_type: "unit", target_id: "14-10", audience_type: "group", audience_id: "g-nov", state: "paid", price_egp: 150, created_at: "2026-01-04" },
  ];
  const u1 = { id: "u1", groupIds: [] };
  const u2 = { id: "u2", groupIds: ["g-nov"] };
  const u3 = { id: "u3", groupIds: [] };

  assert(resolveAccess({ rules, user: u2, ancestors, now }).state === "paid", "قاعدة الوحدة تغلب السلسلة (مجموعة paid)");
  assert(resolveAccess({ rules, user: u1, ancestors, now }).state === "open", "خارج المجموعة: قاعدة المستخدم على السلسلة تغلب «كل الناس»");
  assert(resolveAccess({ rules: rules.filter((r) => r.id !== "r4"), user: u1, ancestors, now }).state === "open", "قاعدة المستخدم تغلب «كل الناس» على نفس السلسلة");
  assert(resolveAccess({ rules: rules.filter((r) => r.id !== "r4"), user: u3, ancestors, now }).state === "locked", "غير المستخدم يقع على قاعدة السلسلة المقفولة");
  assert(resolveAccess({ rules: [], user: u3, ancestors, now }).state === "open", "صفر قواعد = مفتوح");
  assert(
    resolveAccess({ rules: [{ ...rules[1], starts_at: "2027-01-01" }], user: u3, ancestors, now }).state === "open",
    "قاعدة لسه ما بدأتش = مش سارية"
  );
  assert(progressBlock({ requirement: { min_score: 70, require_certificate: true }, levelProgress: { completedUnits: 3, totalUnits: 5, score: 90 }, certificate: null }) !== null, "التقدم: وحدات ناقصة تمنع");
  assert(progressBlock({ requirement: { min_score: 70, require_certificate: true }, levelProgress: { completedUnits: 5, totalUnits: 5, score: 60 }, certificate: null }) !== null, "التقدم: درجة أقل من 70 تمنع");
  assert(progressBlock({ requirement: { min_score: 70, require_certificate: true }, levelProgress: { completedUnits: 5, totalUnits: 5, score: 85 }, certificate: null }) !== null, "التقدم: شهادة ناقصة تمنع");
  assert(progressBlock({ requirement: { min_score: 70, require_certificate: true }, levelProgress: { completedUnits: 5, totalUnits: 5, score: 85 }, certificate: { id: "c1" } }) === null, "التقدم: كل الشروط تمام = مسموح");
}
