// بصمة متن البطاقة: بتقيس المحتوى، مش الهوية.
// سبب الوجود (١٤ ديسمبر ٢٠٢٦): إعادة ترقيم v4 غيّرت ٤٢٨ unit_id من غير ما تتغيّر كلمة في
// المتن، فبوابات scopها «البطاقة الجديدة/المتعدّلة» اعتبرت ٤٢٨ بطاقة قديمة جديدة وطلّعت
// دَينها القديم كأنه انحدار. الجديد يتقاس بالمتن، مش بالمعرّف ولا بموضع الفصل.
import crypto from "node:crypto";

// حقول الهوية والترتيب: تغيّرها مش تغيّر في المحتوى.
export const IDENTITY_KEYS = new Set([
  "unit_id", "card_id", "id", "ref", "code_ref",
  "volume", "chapter", "chapter_title", "chapter_order", "order", "index", "position",
]);

export function contentOf(card) {
  const out = {};
  for (const k of Object.keys(card || {}).sort()) {
    if (IDENTITY_KEYS.has(k)) continue;
    out[k] = card[k];
  }
  return out;
}

export function contentFp(card) {
  return crypto.createHash("sha1").update(JSON.stringify(contentOf(card))).digest("hex").slice(0, 16);
}
