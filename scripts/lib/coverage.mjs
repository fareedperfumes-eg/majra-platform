// scripts/lib/coverage.mjs — قاعدة التغطية مرة واحدة.
//
// build-coverage بيولّد coverage.json من هنا، وcheck-coverage بيقيس الصفحات من هنا.
// قبل كده كان الشرط مكتوب مرتين: المولّد بيقرا part_status والبوابة كانت بتقرا part: true،
// فالبوابة كانت بتقول ٤٢٦ والملف بيقول ٤٤٢، والاتنين «صح» في نظر نفسيهما.
// القاعدة: أي شرط تغطية بيتكتب هنا وبس. ممنوع أي سكربت تاني يعدّ الوحدات بنفسه.
import fs from "node:fs";
import path from "node:path";

/** القيم المعروفة لـpart_status — أي قيمة تانية توقف البناء، مش تتخطى في صمت. */
export const KNOWN_PART_STATUS = new Set(["missing_work", "declared_boundary", "source_not_held"]);

/**
 * يحسب التغطية من ملفات الحلقات نفسها.
 * covered = أكواد الوحدات اللي حلقة كاملة بتغطيها (+ اللي متغطّاة بالإحالة).
 * part_status هو اللي بيحدد التغطية. `part: true` وصف الملف المصدر (جزء من وثيقة أكبر)،
 * وعمره ما بيتشال، فمكانه مش عدّاد التغطية.
 */
export function computeCoverage(ROOT) {
  const seriesDir = path.join(ROOT, "content/series");
  const covered = new Set();
  const partMissingWork = new Set();
  const partDeclaredBoundary = new Set();
  const partSourceNotHeld = new Set();
  const badPartStatus = [];
  const seriesSet = new Set();
  let episodes = 0;

  for (const s of fs.readdirSync(seriesDir)) {
    const dir = path.join(seriesDir, s);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!/^e\d+\.json$/.test(f)) continue;
      episodes++;
      seriesSet.add(s);
      const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const u of ep.units ?? []) {
        const code = typeof u === "string" ? u : u.code;
        if (!code) continue;
        const st = typeof u === "object" ? String(u.part_status || "").trim() : "";
        if (st && !KNOWN_PART_STATUS.has(st)) {
          badPartStatus.push(`${ep.id || f}: ${code} «${st}»`);
          continue;
        }
        if (st === "missing_work") partMissingWork.add(code);
        else if (st === "declared_boundary") partDeclaredBoundary.add(code);
        else if (st === "source_not_held") partSourceNotHeld.add(code);
        else covered.add(code);
      }
    }
  }
  // الوحدة اللي ليها حلقة كاملة مابتتحسبش جزئية بأي سبب.
  for (const code of covered) {
    partMissingWork.delete(code);
    partDeclaredBoundary.delete(code);
    partSourceNotHeld.delete(code);
  }

  // وحدات متغطّاة بالإحالة: series.json بيفرّض referrals (كود وحدة + سلسلة + حلقات).
  // الوحدة بتتحسب مغطّاة لأنها مشروحة بالكامل في سلسلة تانية، من غير حلقة مكررة هنا.
  const referredCodes = [];
  const missingReferralTargets = [];
  for (const s of fs.readdirSync(seriesDir)) {
    const dir = path.join(seriesDir, s);
    if (!fs.statSync(dir).isDirectory()) continue;
    const metaPath = path.join(dir, "series.json");
    if (!fs.existsSync(metaPath)) continue;
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    for (const r of meta.referrals ?? []) {
      if (!r?.code) continue;
      // السلسلة الهدف بتتقرا من جذر content/series، مش من جوّه سلسلة المصدر
      const target = path.join(seriesDir, String(r.series ?? ""));
      for (const n of r.eps ?? []) {
        if (!fs.existsSync(path.join(target, `e${n}.json`))) {
          missingReferralTargets.push(`${meta.id}: إحالة ${r.code} بتشاور على حلقة مش موجودة (${r.series} e${n})`);
        }
      }
      if (!covered.has(r.code)) referredCodes.push({ code: r.code, series: r.series ?? s, eps: r.eps ?? [] });
      covered.add(r.code);
    }
  }

  // إجمالي وحدات المنهج — من curriculum.ts، مصدر الخطة الوحيد.
  const src = fs.readFileSync(path.join(ROOT, "src/data/curriculum.ts"), "utf8");
  const cur = JSON.parse(src.slice(src.indexOf("= {") + 2, src.lastIndexOf("}") + 1));
  let total = 0;
  for (const s of cur.series) total += (s.units ?? []).length;

  // مؤشر تاني: الوحدة اللي ليها «حلقة مخصّصة» — حلقة بتشاور على وحدة واحدة بس.
  // مؤشر وجود مش حكم تغطية، وبيتحسب من نفس الملفات عشان يفضل قابلاً لإعادة الإنتاج.
  const dedicated = new Set();
  for (const s of fs.readdirSync(seriesDir)) {
    const dir = path.join(seriesDir, s);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!/^e\d+\.json$/.test(f)) continue;
      const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      const list = (ep.units ?? []).map((u) => (typeof u === "string" ? u : u.code)).filter(Boolean);
      if (list.length === 1) dedicated.add(list[0]);
    }
  }

  return {
    covered,
    partMissingWork,
    partDeclaredBoundary,
    partSourceNotHeld,
    badPartStatus,
    episodes,
    seriesSet,
    referredCodes,
    missingReferralTargets,
    dedicated,
    total,
    seriesDirs: new Set(fs.readdirSync(seriesDir).filter((d) => fs.statSync(path.join(seriesDir, d)).isDirectory())).size,
  };
}
