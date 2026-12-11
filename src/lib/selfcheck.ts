/**
 * مساعدة تذكّر للإجابات المفتوحة — مش تصحيح ومش درجة.
 *
 * اللي بتعمله بالظبط: بتستخرج «كلمات أساسية» من الإجابة النموذجية بقاعدة ميكانيكية معلنة،
 * وبتقول للطالب كام واحدة منهم ظهرت في كلامه. مفيش نسبة، مفيش رقم تقييم، مفيش حكم —
 * الحكم للطالب نفسه في آخر الشاشة. أي إضافة هنا لازم تعدّي بوابة `check-selfcheck-no-score`.
 */

const STOP = new Set([
  "في", "من", "على", "إلى", "الى", "عن", "أن", "ان", "إن", "مع", "أو", "او", "ثم", "قد", "كل",
  "هو", "هي", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي", "الذين", "ما", "لا", "لم", "لن", "و",
  "بين", "عند", "حتى", "كما", "لكن", "بعد", "قبل", "أي", "اي", "أيضا", "أيضًا", "كذلك", "يكون",
  "تكون", "يجب", "يمكن", "إذا", "اذا", "حين", "حيث", "لأن", "لان", "بها", "به", "فيه", "فيها",
]);

/** كلمات الإجابة النموذجية اللي تستاهل إن الطالب يفتكرها: ٣ حروف أو أكتر، ومن غير أدوات الربط. */
export function keyTerms(model: string): string[] {
  const words = String(model || "")
    .replace(/[«»"'()\[\]،,.؛;:!؟?…\-–—]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^[0-9٠-٩]+$/.test(w));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    const k = w.replace(/^(ال)/, "");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(w);
  }
  return out.slice(0, 8);
}

/** كام كلمة أساسية ظهرت في إجابة الطالب — عدد ومجموعة، مش نسبة. */
export function coverage(answer: string, model: string): { hit: number; total: number; matched: string[] } {
  const terms = keyTerms(model);
  const body = String(answer || "").replace(/[\u064B-\u0652\u0640]/g, "");
  const matched = terms.filter((t) => body.includes(t.replace(/[\u064B-\u0652\u0640]/g, "")));
  return { hit: matched.length, total: terms.length, matched };
}
