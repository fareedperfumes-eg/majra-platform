import Link from "next/link";
import { notFound } from "next/navigation";
import fs from "node:fs";
import path from "node:path";
import { volumeByNumber, type EncCard } from "@/data/encyclopedia";
import { bookOfChapter, chapterUrl } from "@/data/encyclopedia-books";
import { topicOfChapter } from "@/data/encyclopedia-topics";
import { legacyAnchor } from "@/data/encyclopedia-anchors";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// سطر «المصدر:» تحت البطاقة — مطلوب في المجلد ٩ بس دلوقتي (ch01–ch04).
// لتوسيعه لمجلد تاني: ضيف رقمه هنا.
const SOURCE_LINE_VOLS = new Set([9]);

// سطر «المصدر:» يظهر كذلك لأي بطاقة إسنادها الخارجي صريح («كود N · ص P») حتى لو
// المجلد مش في القائمة فوق — عشان الفصول اللي اتعاد إسنادها ما تفضلش مخفية،
// والفصول اللي لسه بإحالة داخلية («المجلد ١ · ص N») تفضل مخفية.
const EXTERNAL_REF = /^كود\s+\d+\s+·\s+ص\s+/;

// أسماء الأشكال في الباندلات بتيجي أحيانًا من غير امتداد (.svg) زي ch05،
// والملف نفسه موجود بالامتداد. بنضيفه هنا في العرض بدل ما نلمس المحتوى.
function figureFile(name: string): string {
  return /\.(svg|png|jpe?g|webp|gif)$/i.test(name) ? name : `${name}.svg`;
}
const TYPE_AR: Record<string, string> = {
  concept: "مفهوم",
  rule: "قاعدة",
  number: "رقم",
  example: "مثال",
  mistake: "خطأ",
  check: "فحص",
};

type MovedOut = { unit_id: string; title?: string; to: string; to_volume: string; to_chapter: string };
type Chapter = { v: number; key: string; titleAr: string; titleEn: string; count: number; cards: EncCard[]; moved_out?: MovedOut[] };

// نص المصدر (source_ref) مش في الـpayload العام للموسوعة. بنقراه وقت البناء من ملف الأدمن
// ونربطه بالبطاقة بالـid — من غير ما نغيّر الـpayload ولا نعيد صياغة النص.
// تصنيف مصدر البطاقة من فهرس البطاقات (public/data/cards-index.json).
// البطاقة اللي مصدرها مش وثيقة (تحرير · فجوة · قياس داخلي) ما تعرضش سطرها
// بشكل استشهاد بوثيقة، لأن الشكل نفسه هو اللي بيوهم الطالب.
let cardKinds: Map<string, string> | null = null;
function sourceKind(id: string): string | undefined {
  if (!cardKinds) {
    cardKinds = new Map();
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), "public/data/cards-index.json"), "utf8");
      const all = JSON.parse(raw) as { cards?: Array<{ card_id: string; source_kind?: string }> };
      for (const c of all.cards ?? []) if (c.source_kind) cardKinds.set(c.card_id, c.source_kind);
    } catch {
      // الفهرس مش موجود → الصفحة تشتغل بسطر المصدر زي ما هو.
    }
  }
  return cardKinds.get(id);
}

const KIND_HEAD: Record<string, string> = {
  authored: "مؤلَّف",
  gap: "فجوة",
  "internal-measurement": "قياس داخلي",
};
const KIND_LABEL: Record<string, string> = {
  authored: "من تحرير المنصة",
  gap: "مصدر مقترح — لم يُعتمد بعد",
  "internal-measurement": "قياس داخلي على بيانات المنصة",
};
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
// رقم الصفحة بيتعرض بصيغة الوثيقة (أرقام لاتينية) عشان الطالب يلاقيه في الكتاب.
// البيانات نفسها ما تتلمسش — التغيير في العرض بس.
function asciiPage(ref: string): string {
  return ref.replace(/(ص\s+)([^\s·]+)/, (_m, p: string, page: string) =>
    p + page.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))),
  );
}

let srcRefs: Map<string, string> | null = null;
let quoteRefs: Map<string, string> | null = null;
let quoteVisuals: Map<string, string> | null = null;
let quoteKinds: Map<string, string> | null = null;
// قاعدة page-edition (scripts/lib/page-edition.mjs): رقم صفحة على وثيقة مش مقيسة أو على طبعة
// تانية = «الصفحة غير متحققة» بتتعرض للطالب. الحالة بتتقري من docs/doc-status.csv وقت البناء،
// فلو وثيقة بقت measured العلامة بتتشال لوحدها.
let docStatus: Map<string, string> | null = null;
const PE_PAGE = /(?:^|[\s·(])ص(?:فحة|فحات)?\s*[٠-٩\d]+/;
const PE_SECTION = /(?:القسم|قسم|البند|بند|§|section)\s*[٠-٩\d]/i;
const PE_PART_PAGE = /[IVX]{1,4}\s*\.\s*\d+\s*-\s*\d+/;
function needsUnverified(ref: string, status: string): boolean {
  const s = status.trim().toLowerCase().replace(/_/g, "-");
  if (!PE_PAGE.test(ref)) return false;
  if (s === "no-text") return true;
  if (s === "extract") return !PE_PART_PAGE.test(ref);
  if (s === "edition-mismatch") return !PE_SECTION.test(ref);
  return false;
}
function pageUnverified(v: number, key: string, id: string): boolean {
  const ref = srcRefs?.get(`${v}/${key}|${id}`);
  if (!ref || !docStatus) return false;
  const m = /^كود\s+([0-9]+)/.exec(ref.trim());
  if (!m) return false;
  const st = docStatus.get(m[1].replace(/^0+(?=\d)/, ""));
  return st ? needsUnverified(ref, st) : false;
}

function quoteOf(v: number, key: string, id: string): string | undefined {
  sourceRef(v, key, id);
  return quoteRefs?.get(`${v}/${key}|${id}`);
}

function quoteKind(v: number, key: string, id: string): string | undefined {
  sourceRef(v, key, id);
  return quoteKinds?.get(`${v}/${key}|${id}`);
}

function quoteVisual(v: number, key: string, id: string): string | undefined {
  sourceRef(v, key, id);
  return quoteVisuals?.get(`${v}/${key}|${id}`);
}

function sourceRef(v: number, key: string, id: string): string | undefined {
  if (!srcRefs) {
    srcRefs = new Map();
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), "src/data/encyclopedia-admin.json"), "utf8");
      const all = JSON.parse(raw) as Record<string, Array<{ id: string; source_ref?: string; quote?: string; quote2?: string; page_reference_unverified?: boolean }>>;
      quoteRefs = new Map();
      quoteVisuals = new Map();
      quoteKinds = new Map();
      for (const [chapterKey, cards] of Object.entries(all)) {
        for (const c of cards) {
          if (c.source_ref) srcRefs.set(`${chapterKey}|${c.id}`, c.source_ref);
          const vi = (c as { visual_image?: string }).visual_image;
          if (vi) quoteVisuals.set(`${chapterKey}|${c.id}`, vi);
          const qk = (c as { quote_kind?: string }).quote_kind;
          if (qk) quoteKinds.set(`${chapterKey}|${c.id}`, qk);
          const q = [c.quote, c.quote2].filter((x) => x && String(x).trim()).join("\n…\n");
          if (q) quoteRefs.set(`${chapterKey}|${c.id}`, q);
        }
      }
      docStatus = new Map();
      try {
        const csv = fs.readFileSync(path.join(process.cwd(), "docs/doc-status.csv"), "utf8").replace(/^\uFEFF/, "");
        const lines = csv.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
        const head = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
        const ic = head.indexOf("code"), is = head.indexOf("doc_status");
        if (ic >= 0 && is >= 0) {
          for (const l of lines.slice(1)) {
            const cells = l.split(",");
            const code = String(cells[ic] || "").trim().replace(/"/g, "").replace(/^0+(?=\d)/, "");
            if (code) docStatus.set(code, String(cells[is] || "").trim().replace(/"/g, ""));
          }
        }
      } catch {
        docStatus = null; // مفيش ملف: مفيش علامة، والباقي زي ما هو
      }
    } catch {
      // لو الملف مش موجود، الصفحة تشتغل زي ما هي من غير سطر المصدر.
    }
  }
  const ref = srcRefs.get(`${v}/${key}|${id}`);
  if (!ref) return undefined;
  // لو البطاقة مصدرها مش وثيقة، البادئة بتقول ده صريح بدل ما تبان استشهادًا.
  const kind = sourceKind(id);
  const head = kind ? KIND_HEAD[kind] : undefined;
  const label = kind ? KIND_LABEL[kind] : undefined;
  const labelled = head && label && ref.startsWith(head) ? ref.replace(head, label) : ref;
  // قرار المالك (١٤ ديسمبر ٢٠٢٦): حالة سير العمل جوانا مش معلومة للقارئ.
  // «needs: acquisition» و«لم يُعتمد بعد» و«نوع مصدر:» بتتشال من الوجه، والمعنى يفضل («مصدر مقترح»).
  const clean = labelled
    .replace(/\s*·?\s*needs:\s*[a-z_]+/gi, "")
    .replace(/\s*·?\s*لم يُعتمد بعد/g, "")
    .replace(/\s*·?\s*نوع مصدر:\s*/g, " · ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*·\s*·\s*/g, " · ")
    .replace(/^\s*·\s*|\s*·\s*$/g, "")
    .trim();
  return asciiPage(clean);
  // قرار المالك (٨ ديسمبر ٢٠٢٦): كل بطاقة عندها source_ref بتعرض سطرها.
  // الشكل الصارم بقى علمًا للمراجعة (data-ref-format="loose") مش بوابة بتخفي السطر.
  return ref;
}

export function readChapter(v: number, key: string): Chapter | null {
  try {
    const file = path.join(process.cwd(), "public/data/encyclopedia", `v${v}`, `${key}.json`);
    return JSON.parse(fs.readFileSync(file, "utf8")) as Chapter;
  } catch {
    return null;
  }
}


export async function ChapterView({ vNum, chapter }: { vNum: number; chapter: string }) {
  const v = volumeByNumber(vNum);
  const ch = readChapter(vNum, chapter);
  if (!v || !ch) notFound();
  const idx = v.chapters.findIndex((c) => c.key === chapter);
  const topic = topicOfChapter(vNum, chapter);
  const inBook = bookOfChapter(vNum, chapter);
  const metaOf = (bv: number, bk: string) => volumeByNumber(bv)?.chapters.find((c) => c.key === bk);
  type Nav = { href: string; titleAr: string };
  let prev: Nav | null = null;
  let next: Nav | null = null;
  if (inBook) {
    const p = inBook.book.chapters[inBook.idx - 1];
    const n = inBook.book.chapters[inBook.idx + 1];
    if (p) prev = { href: chapterUrl(p.v, p.key), titleAr: metaOf(p.v, p.key)?.titleAr ?? p.key };
    if (n) next = { href: chapterUrl(n.v, n.key), titleAr: metaOf(n.v, n.key)?.titleAr ?? n.key };
  } else {
    const p = idx > 0 ? v.chapters[idx - 1] : null;
    const n = idx >= 0 && idx < v.chapters.length - 1 ? v.chapters[idx + 1] : null;
    if (p) prev = { href: `/encyclopedia/v${v.v}/${p.key}/`, titleAr: p.titleAr };
    if (n) next = { href: `/encyclopedia/v${v.v}/${n.key}/`, titleAr: n.titleAr };
  }

  // لو كل عناوين الفصل بتبدأ بنفس البادئة («المقدمة — …») نشيلها في العرض بس، والداتا ما تتلمسش.
  const prefix = (() => {
    if (ch.cards.length < 2) return "";
    const heads = ch.cards.map((c) => {
      const i = c.title.indexOf("—");
      return i > 0 ? c.title.slice(0, i + 1).trim() : null;
    });
    if (heads.some((h) => h === null)) return "";
    const first = heads[0] as string;
    return heads.every((h) => h === first) ? first : "";
  })();
  const title = (t: string) => (prefix && t.startsWith(prefix) ? t.slice(prefix.length).trim() : t);

  const chapterNav = (
    <nav aria-label="التنقل بين الفصول" className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
      {prev ? (
        <Link href={prev.href} className="card px-3 py-2 hover:border-accent">
          <span className="block text-[10px] text-muted">الفصل السابق</span>
          <span className="font-bold text-ink">{prev.titleAr}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} className="card px-3 py-2 text-left hover:border-accent">
          <span className="block text-[10px] text-muted">الفصل التالي</span>
          <span className="font-bold text-ink">{next.titleAr}</span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );

  return (
    <article className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/encyclopedia/" className="hover:text-accent">الموسوعة</Link>
          {inBook ? (
            <>
              {" · "}
              <Link href={`/encyclopedia/${inBook.book.slug}/`} className="hover:text-accent">
                {inBook.book.titleAr}
              </Link>
              {" · الباب "}{ar(inBook.idx + 1)}
            </>
          ) : topic ? (
            <>
              {" · "}
              <Link href={`/encyclopedia/topics/${topic.slug}/`} className="hover:text-accent">
                {topic.titleAr}
              </Link>
            </>
          ) : null}
          {" · "}
          <Link href={`/encyclopedia/v${v.v}/`} className="hover:text-accent">المجلد {ar(v.v)}</Link>
        </p>
        <h1 className="section-title mt-1">{ch.titleAr}</h1>
        <p className="mt-2 text-[12px] text-muted">
          <span className="num font-mono" dir="ltr">{ch.key}</span> · {ar(ch.cards.length)} بطاقة
          {(() => {
            const g = ch.cards.filter((c) => c.needs_source).length;
            const m = ch.cards.filter((c) => c.computed_value).length;
            const k = ch.cards.filter((c) => c.chat_source && c.chat_source.date).length;
            const a = ch.cards.filter((c) => c.derivation === "authored").length;
            if (!g && !m && !k && !a) return null;
            return <> · فجوات معلنة: {ar(g)} · محسوب: {ar(m)} · من الشات: {ar(k)} · مؤلَّف: {ar(a)} من {ar(ch.cards.length)}</>;
          })()}
          {ch.titleEn ? <> · <span dir="ltr">{ch.titleEn}</span></> : null}
        </p>
      </header>

      {ch.moved_out?.length ? (
        <section className="card border-dashed p-4">
          <h2 className="font-display text-[15px] font-bold text-ink">بطاقات اتنقلت من الفصل ده</h2>
          <p className="mt-2 text-[13px] leading-7 text-ink/80">
            {ar(ch.moved_out.length)} بطاقات اتنقلت لفصل البرك.
          </p>
          <ul className="mt-3 space-y-1.5 text-[13.5px] leading-7">
            {ch.moved_out.map((m) => (
              <li key={m.unit_id} id={m.unit_id} className="scroll-mt-24">
                <Link
                  href={`/encyclopedia/${m.to_volume}/${m.to_chapter}/#${m.unit_id}`}
                  className="text-ink underline decoration-dotted hover:text-accent-strong"
                >
                  {m.title ?? m.unit_id}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {chapterNav}

      <section className="space-y-3">
        {ch.cards.map((c) => {
          // قرار المالك (١٠ ديسمبر ٢٠٢٦ · 89552150): المرجع يرجع على البطاقة والكود يتشال.
          // الشيب بيعرض صفحة الوثيقة لو المرجع فيه صفحة، ولو مفيش صفحة يفضل المعرّف لوحده —
          // مفيش رقم مسلسل تاني مالوش معنى للقارئ (كان `{c.id} · {i + 1}`).
          const ref = sourceRef(vNum, chapter, c.id);
          const shown = ref ? ref.replace(/^كود\s+\d+\s*·\s*/, "").trim() : null;
          // السطر عربي والتقسيم اللاتيني («§6.2») بيتعرض dir=ltr عشان «§» ما تقلبش الترتيب.
          const segs = shown ? shown.split("·").map((t) => ({ t: t.trim(), ltr: !/[\u0621-\u064A]/.test(t) })) : [];
          return (
          <article key={c.id} id={c.id} className="card scroll-mt-24 p-4">
            {/* اسم قديم للمعرّف: أنجر مخفي عشان اللينكات اللي اتبعتت قبل الترقيم ما تقعش. */}
            {legacyAnchor(v.v, c.id) ? <span id={legacyAnchor(v.v, c.id)!} aria-hidden="true" /> : null}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="chip text-[10px] font-bold text-accent-strong">{TYPE_AR[c.type] ?? c.type}</span>
            </div>
            <h2 className="mt-2 font-display text-[15px] font-extrabold leading-8 text-ink">{iso(title(c.title))}</h2>
            {c.body ? (
              <p className="mt-2 whitespace-pre-line text-[15px] leading-[1.9] text-ink">{iso(c.body)}</p>
            ) : null}
            {c.authored_addendum ? (
              <div className="mt-2 rounded-lg border-r-2 border-line bg-surface-2 px-3 py-2" data-authored-addendum="1">
                <p className="text-[11px] font-bold text-accent-strong">استنتاج — مش منقول</p>
                <p className="mt-1 whitespace-pre-line text-[14px] leading-[1.9] text-ink">{iso(c.authored_addendum)}</p>
              </div>
            ) : null}
            {c.value_currency_note ? (
              <p className="mt-2 inline-block rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted" data-currency-note="1">
                {iso(c.value_currency_note)}
              </p>
            ) : null}
            {quoteOf(v.v, ch.key, c.id) ? (
              <details className="mt-2 rounded-lg border border-line bg-surface px-3 py-2 text-[12px] leading-6 text-muted" data-original-quote="1">
                <summary className="cursor-pointer font-bold text-ink">
                  {quoteKind(v.v, ch.key, c.id) === "supporting" ? "اعرض الاقتباس المساند" : quoteKind(v.v, ch.key, c.id) === "supporting-partial" ? "اعرض الاقتباس المساند (جزئي)" : "اعرض الاقتباس الأصلي"}
                </summary>
                {String(quoteKind(v.v, ch.key, c.id) || "").startsWith("supporting") ? (
                  <p className="mt-1 text-[10px] leading-5 text-muted" data-quote-kind="supporting">
                    {quoteKind(v.v, ch.key, c.id) === "supporting-partial" ? "مقطع من المصدر بيسند جزء من كلام البطاقة — مش بيغطي كل اللي البطاقة قالته." : "مقطع من المصدر بيسند كلام البطاقة — مش الجملة اللي البطاقة اتنقلت منها."}
                  </p>
                ) : null}
                <p className="mt-2 whitespace-pre-line border-r-2 border-amber-300 pr-2 text-[13px] leading-7 text-ink">
                  {iso(quoteOf(v.v, ch.key, c.id)!)}
                </p>
                {quoteVisual(v.v, ch.key, c.id) ? (
                  <figure className="mt-3" data-quote-visual="1">
                    <img
                      src={`${BASE}/${quoteVisual(v.v, ch.key, c.id)}`}
                      alt="صورة صفحة المصدر"
                      className="w-full rounded-lg border border-line bg-surface"
                      loading="lazy"
                    />
                    <figcaption className="mt-1 text-[10px] leading-5 text-muted">صورة الصفحة اللي الاقتباس مقروء منها بالعين.</figcaption>
                  </figure>
                ) : null}
              </details>
            ) : (
              <p className="mt-2 text-[11px] leading-6 text-muted" data-original-quote="none">
                البطاقة دي مش مقتبسة من نص.
              </p>
            )}
            {c.needs_source ? (
              <p className="mt-2 rounded-lg border border-dashed border-amber-400 bg-amber-50/60 px-3 py-2 text-[12px] leading-6 text-amber-900" data-origin-note="needs_source">
                <span className="font-bold">فجوة معلنة · المصدر المطلوب: </span>
                <span className="font-extrabold">{iso(c.needs_source)}</span>
              </p>
            ) : null}
            {c.computed_value ? (
              <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-6 text-amber-900" data-origin-note="computed_value">
                <span className="font-bold">محسوب · </span>
                <span className="num font-extrabold" dir="ltr">{c.computed_value}</span>
              </p>
            ) : null}
            {c.chat_source && c.chat_source.date ? (
              <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-6 text-amber-900" data-origin-note="chat_source">
                <span className="font-bold">من الشات · </span>
                <span className="font-extrabold">{c.chat_source.date}</span>
                {c.chat_source.href ? (
                  <>
                    {" · "}
                    <a className="underline" href={c.chat_source.href} target="_blank" rel="noreferrer">
                      الأصل
                    </a>
                  </>
                ) : null}
              </p>
            ) : null}
            {c.derivation === "inference" || c.derivation === "advisory" ? (
              <p
                className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-6 text-amber-900"
                data-derivation={c.derivation}
              >
                {c.derivation === "inference"
                  ? "استنتاج من فريق المنصة، مش من الوثيقة."
                  : "إرشاد من فريق المنصة، مش نص الوثيقة."}
              </p>
            ) : null}
            {c.duplicate_of ? (
              <p className="mt-2 text-[12px] leading-6 text-muted">
                مكررة مع <span className="num font-mono" dir="ltr">{c.duplicate_of}</span>
              </p>
            ) : null}
            {c.figure ? (
              <img
                src={`${BASE}/encyclopedia/v${v.v}/figures/${figureFile(c.figure)}`}
                alt={c.title}
                className="mt-3 w-full rounded-lg border border-line bg-surface"
                loading="lazy"
              />
            ) : null}
            {/* قرار المالك (١٠ ديسمبر ٢٠٢٦ · 89552150): سطر المرجع ظاهر، والكود مش ظاهر.
                الحقول (source_ref · quote · page · edition) زي ما هي في الملفات والبوابات. */}
            {shown ? (
              <p className="mt-2 text-[11px] leading-6 text-muted" data-source-ref="1">
                المصدر:{" "}
                {segs.map((g, k) => (
                  <span key={k}>
                    {k > 0 ? " · " : null}
                    {g.ltr ? (
                      <span className="num" dir="ltr">
                        {/* ١٥ ديسمبر ٢٠٢٦: أقواس عربية جوه استشهاد لاتيني (زي «§V-5-2 (أ)(ب)») بتتقلب
                            في العرض ثنائي الاتجاه. كل مجموعة أقواس عربية بتتعزل في bdi فترجع لترتيبها. */}
                        {g.t.split(/(\([^()]*[\u0600-\u06FF][^()]*\))/g).map((part, pi) =>
                          /\([^()]*[\u0600-\u06FF][^()]*\)/.test(part) ? <bdi key={pi}>{part}</bdi> : <span key={pi}>{part}</span>
                        )}
                      </span>
                    ) : (
                      g.t
                    )}
                  </span>
                ))}
              </p>
            ) : null}
          </article>
          );
        })}
      </section>

      {chapterNav}
    </article>
  );
}
