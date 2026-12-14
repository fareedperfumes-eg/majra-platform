// عنوان الوثيقة في source_ref — دالة واحدة للبناء والبوابة.
//
// المشكلة اللي الدالة دي بتحلها: بطاقة بتستشهد بـ«كود 02 · ص 112» — كود وصفحة
// بلا عنوان وثيقة. البوابة بترفضها، والبناء بينشرها. القارئ بيشوف كود بلا اسم.
// لو صلّحنا البطاقات بإيدينا، الغلط يرجع في المجلد الجاي. فالتصحيح بيحصل هنا،
// مرة واحدة، وكل من بيقرا source_ref بيمر على نفس الدالة.
//
// القاعدة (docs/one-transform-rule.md): أي تحويل على بيانات البطاقة لازم تمر على
// نفس الدالة في البناء والبوابة. لو الاتنين بيقروا حاجة بطريقتين، العيب في المعمار.

const PAGEISH = /^(?:ص|صفحة|صفحات|pdf|p\.?)\s*[0-9٠-٩]/i;

/** الجزء اللي فيه عنوان وثيقة (٨ حروف عربية أو لاتينية على الأقل)، أو "" */
export function titlePartOf(sourceRef) {
  for (const part of String(sourceRef || "").split(/[·|]/)) {
    const q = part.replace(/^\s*كود\s*[0-9٠-٩]{1,3}\s*/, "").trim();
    if (!q || PAGEISH.test(q)) continue;
    if ((q.match(/[\u0621-\u064A]/g) || []).length >= 8) return q;
    if ((q.match(/[A-Za-z]/g) || []).length >= 8) return q;
  }
  return "";
}

/** كود البطاقة من source_ref، أو null */
export function codeOf(sourceRef) {
  const m = String(sourceRef || "").match(/كود\s*([0-9٠-٩]{1,3})/);
  return m ? String(Number(m[1].replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)))) : null;
}

/**
 * يحقن عنوان الوثيقة في source_ref لو ناقص وعندنا عنوان للكود.
 * namesByCode: Map<code, string[]> — العناوين المعروفة للكود (من المانيفست).
 */
export function resolveSourceRef(sourceRef, namesByCode) {
  const sr = String(sourceRef || "").trim();
  if (!sr) return sr;
  if (titlePartOf(sr)) return sr;
  const code = codeOf(sr);
  if (code === null || !namesByCode) return sr;
  const names = namesByCode.get(code) || namesByCode.get(String(code)) || [];
  const name = (names || []).find((n) => n && n.trim().length > 6);
  if (!name) return sr;
  const m = sr.match(/^(.*?كود\s*[0-9٠-٩]{1,3})\s*·\s*(.*)$/);
  const head = m ? m[1] : `كود ${code}`;
  const tail = m ? m[2] : sr;
  return `${head} · ${name.trim()} · ${tail}`;
}

/** يبني خريطة الأكواد → العناوين من صفوف المانيفست (code, file, title). */
export function namesByCodeFrom(rows) {
  const map = new Map();
  const clean = (s) => String(s || "").replace(/\.(pdf|zip|docx?)$/i, "").replace(/^[0-9٠-٩]{1,3}\s+/, "").trim();
  for (const r of rows) {
    const code = String(r.code ?? "").trim();
    if (!code) continue;
    const key = String(Number(code.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))));
    const names = [clean(r.title), clean(r.file)].filter((x) => x.length > 6);
    if (!names.length) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(...names);
  }
  return map;
}
