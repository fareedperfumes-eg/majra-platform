import type { ReactNode } from "react";

/* عزل ثنائي الاتجاه لتوكنات الأرقام اللاتينية.
   أي توكن فيه رقم لاتيني (4-1 · TM 5-813-3 · pH 7.48 · 12,880 · 10⁻³ · mg/L)
   بيتلف في bdi dir="ltr" عشان مايتقلبش مع النص العربي حواليه.
   التوكنات الملزوقة بحرف عربي (زي «ص2-27») بتتساب زي ما هي: بترندر صح أصلاً. */
/* الأقواس والوسط · داخل التوكن كمان: صيغة زي Al2(SO4)3·14.3H2O لازم تتلف
   كلها في عزل واحد، وإلا كل قوس بيتعزل لوحده ويتقلب. */
const TOKEN =
  /[A-Za-zµμ°][A-Za-z0-9µμ°%+\-–.,/\\:()·…]*\d[A-Za-z0-9µμ°%+\-–.,/\\:()·…]*|\d[A-Za-z0-9µμ°%+\-–.,/\\:()·…]*/g;
/* الحالة الوحيدة اللي بنسيب فيها الرقم من غير عزل: لما يكون ملزوق في «ص»
   زي «ص2-27»، لأن ده بترندر صح أصلاً ولفّه بيلخبط الحرف عن الرقم.
   أي حرف عربي تاني (واو العطف، أو التطويل في «لـ20%») مش سبب للتخطي. */
/* «ص2-15» كان بيتساب بلا عزل فالمدى بيتقلب «15-2ص». الحل: عزل المدى نفسه
   (bdi dir="ltr") وسيب «ص» بره العزل — فتترندر «ص2-15» صح. */
const PAGE_PREFIX = /(?!)/;

const WJ = "\u2060";

/** الوحدات تفضل كتلة واحدة: مفيش كسر عند الشرطة المائلة */
export function keepUnits(text: string): string {
  return text.replace(/(\S)\/(\S)/g, `$1${WJ}/${WJ}$2`);
}

export function iso(text: string): ReactNode {
  if (!text) return text;
  text = keepUnits(text);
  if (!/\d/.test(text)) return text;
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(text))) {
    const tok = m[0].replace(/[.,]+$/, "");
    if (!tok) continue;
    const before = text.slice(Math.max(0, m.index - 1), m.index);
    if (PAGE_PREFIX.test(before)) continue; // «ص2-27»
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      <bdi key={`b${i++}`} dir="ltr">
        {tok}
      </bdi>,
    );
    last = m.index + tok.length;
  }
  if (!out.length) return text;
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** إشارة الاتجاه للسحب باللمس.
 *
 * قرار المالك ١١ ديسمبر ٢٠٢٦: أي تفاعل بيقرا إحداثيات فيزيائية (clientX · pageX · deltaX)
 * لازم يعدّي على dirSign. في RTL «التالي» على شمال القارئ، فالسحب لليسار لازم يبقى
 * «السابق» — من غير القلبة دي المستخدم بيسحب في الاتجاه الطبيعي وبيطلع له الكارت الغلط.
 * الأنيميشن مش داخل هنا: :dir(rtl) في globals.css بيتعامل مع الاتجاه بنفسه.
 */
export function dirSign(): 1 | -1 {
  if (typeof document === "undefined") return 1;
  const d =
    document.documentElement.getAttribute("dir") ||
    getComputedStyle(document.documentElement).direction;
  return String(d).toLowerCase().startsWith("rtl") ? -1 : 1;
}
