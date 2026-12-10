const cache = new Map<number, Intl.NumberFormat>();

/** Engineering display: latin digits, fixed decimals, thousands separators. */
export function formatNum(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "—";
  let formatter = cache.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    cache.set(digits, formatter);
  }
  return formatter.format(value);
}

export function formatPercent(part: number, total: number): string {
  if (total <= 0) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

/* ---------- التاريخ: صيغة واحدة في المنصة كلها ----------
   «٧ ديسمبر ٢٠٢٦» و«٧ ديسمبر ٢٠٢٦، ٥:٠٠ م». أرقام عربية-هندية زي باقي الواجهة،
   ومفيش صيغة رقمية مختصرة (٧/١٢/٢٦) ولا ISO خام (2026-12-07) في أي شاشة. */
const AR_D = "٠١٢٣٤٥٦٧٨٩";
const arDigits = (s: string) => s.replace(/\d/g, (d) => AR_D[Number(d)]);
export { arDigits };
const AR_MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export function formatDateAr(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === "") return "غير مذكور";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "غير مذكور";
  return arDigits(`${d.getDate()} ${AR_MONTHS[d.getMonth()]} ${d.getFullYear()}`);
}

export function formatDateTimeAr(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === "") return "غير مذكور";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "غير مذكور";
  const h24 = d.getHours();
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  const m = String(d.getMinutes()).padStart(2, "0");
  const suffix = h24 < 12 ? "ص" : "م";
  return `${formatDateAr(d)}، ${arDigits(`${h}:${m}`)} ${suffix}`;
}


/* ---------- مدة الفيديو: د:ث ----------
   المدة المكتوبة على المنصة هي مدة الفيديو المقيسة بالثانية، فبتتعرض د:ث.
   «دقائق» مقرّبة كانت بتخلي الطالب يستنى ٧ دقايق ويلاقي ٣. */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}


/* ---------- مدة بالعربي: «٣ ساعات و١٢ دقيقة» ----------
   كل مدة على المنصة بتتحسب بالثانية من مكوّن مقيس، وبتتعرض هنا بوحدة واحدة مفهومة.
   مفيش «ساعة» بتتكتب بإيد: الرقم بييجي من src/data/hours.json.
   أرقام عربية-هندية زي باقي الواجهة، عشان السطر ما يبقاش نصّه لاتيني ونصّه عربي. */
export function formatSpan(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const total = Math.round(seconds / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const hour = (n: number) => (n === 1 ? "ساعة" : n === 2 ? "ساعتين" : n <= 10 ? `${n} ساعات` : `${n} ساعة`);
  const minute = (n: number) => (n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? `${n} دقائق` : `${n} دقيقة`);
  if (!h) return arDigits(minute(m));
  if (!m) return arDigits(hour(h));
  return `${arDigits(hour(h))} و${arDigits(minute(m))}`;
}
