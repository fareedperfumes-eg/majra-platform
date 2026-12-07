import type { ReactNode } from "react";

/* عزل ثنائي الاتجاه لتوكنات الأرقام اللاتينية.
   أي توكن فيه رقم لاتيني (4-1 · TM 5-813-3 · pH 7.48 · 12,880 · 10⁻³ · mg/L)
   بيتلف في bdi dir="ltr" عشان مايتقلبش مع النص العربي حواليه.
   التوكنات الملزوقة بحرف عربي (زي «ص2-27») بتتساب زي ما هي: بترندر صح أصلاً. */
const TOKEN =
  /[A-Za-zµμ°][A-Za-z0-9µμ°%+\-–.,/\\:]*\d[A-Za-z0-9µμ°%+\-–.,/\\:]*|\d[A-Za-z0-9µμ°%+\-–.,/\\:]*/g;
const AR = /[\u0600-\u06FF\u0750-\u077F]/;

export function iso(text: string): ReactNode {
  if (!text || !/\d/.test(text)) return text;
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(text))) {
    const tok = m[0].replace(/[.,]+$/, "");
    if (!tok) continue;
    const before = m.index > 0 ? text[m.index - 1] : "";
    const after = text[m.index + tok.length] ?? "";
    if (AR.test(before) || AR.test(after)) continue; // ملزوق بحرف عربي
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
