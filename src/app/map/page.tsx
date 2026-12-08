import type { Metadata } from "next";
import Link from "next/link";
import mapData from "@/data/map.json";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "خريطة المنصة",
  description:
    "المنصة كلها مرة واحدة: كل عائلة سلسلة، ووحداتها، وحالة كل وحدة محسوبة من الملفات — مغطّاة بحلقة كاملة، بفيديو، مصدرها مش عندنا، أو في الفهرس بس.",
};

const STATE_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  video: { bg: "#0f766e", fg: "#ffffff", label: "مغطّاة بحلقة كاملة وفيها فيديو" },
  text: { bg: "#dbeafe", fg: "#1e3a8a", label: "مغطّاة بحلقة كاملة بلا فيديو" },
  source_not_held: { bg: "#fef3c7", fg: "#92400e", label: "ليها حلقة ومصدرها مش عندنا" },
  index_only: { bg: "#f3f4f6", fg: "#4b5563", label: "في الفهرس بس (مفيش حلقة)" },
  not_indexed: { bg: "#fee2e2", fg: "#991b1b", label: "في حلقة ومش في الفهرس" },
};

const t = mapData.totals;
const generatedAt = new Date(mapData.generated_at);

export default function MapPage() {
  // الترتيب مقصود: «٢٣ عائلة» و«٢٣ حلقة عليها فيديو» رقمين مختلفين متساويين
  // بالصدفة. لما كانوا في نفس العمود (فوق بعض) كانوا بيقروا كإنهم حاجة واحدة
  // أو كإنه باج. الاتنين بقوا في أركان متقابلة.
  const stats = [
    { n: t.families, label: "عائلة سلسلة ليها حلقات" },
    { n: t.index_units, label: "وحدة في خطة المنهج" },
    { n: t.cards, label: "بطاقة في الفهرس" },
    { n: t.live_links, label: "صفحة حية" },
    { n: t.written_units, label: "مغطّاة بحلقة كاملة" },
    { n: t.units_with_video, label: "حلقة عليها فيديو" },
  ];

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">خريطة المنصة</p>
        <h1 className="section-title mt-1">المنصة كلها مرة واحدة</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">
          كل عائلة سلسلة في صف، وكل وحدة في خلية. الحالة محسوبة من الملفات نفسها: هل الوحدة مغطّاة
          بحلقة كاملة، وهل الحلقة عليها فيديو، وهل مصدرها عندنا. اضغط على أي خلية تروح لصفحة الوحدة.
        </p>
        <p className="mt-1 text-[11px] leading-6 text-muted">
          {ar(t.episodes)} حلقة مكتوبة · {ar(t.source_not_held)} وحدة ليها حلقة ومصدرها مش عندنا ·{" "}
          {ar(t.index_only)} وحدة بلا حلقة · {ar(t.not_indexed)} وحدة في حلقة ومش في الخطة ·{" "}
          {ar(t.chapter_pages)} صفحة فصل في الموسوعة.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <p className="num font-display text-3xl font-extrabold text-ink">{ar(String(s.n))}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{s.label}</p>
          </div>
        ))}
      </section>

      <section className="card p-4">
        <p className="text-[11px] font-bold text-ink">مفتاح الألوان</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {Object.entries(STATE_STYLE).map(([key, st]) => (
            <li key={key} className="flex items-center gap-2 text-[11px] text-muted">
              <span
                className="inline-block h-3 w-3 rounded-sm border border-line"
                style={{ background: st.bg }}
                aria-hidden
              />
              {st.label}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        {mapData.families.map((f) => {
          const withVideo = f.units.filter((u) => u.state === "video").length;
          return (
            <article key={f.id} className="card p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] font-bold tracking-wide text-accent-strong" dir="ltr">
                    {f.id}
                  </p>
                  <h2 className="mt-1 font-display text-base font-bold text-ink">{f.title}</h2>
                </div>
                <p className="text-[11px] text-muted">
                  {ar(String(f.eps))} حلقة · {ar(String(f.units.length))} وحدة ·{" "}
                  {ar(String(withVideo))} بفيديو
                </p>
              </div>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {f.units.map((u) => {
                  const st = STATE_STYLE[u.state] ?? STATE_STYLE.index_only;
                  return (
                    <li key={`${f.id}-${u.code}`}>
                      <Link
                        href={`/unit/${u.code}/`}
                        title={`${u.code} · ${u.title} — ${st.label}`}
                        className="inline-block rounded-md border border-line/70 px-2 py-1 font-mono text-[10px] leading-none transition hover:opacity-80"
                        style={{ background: st.bg, color: st.fg }}
                        dir="ltr"
                      >
                        {u.code}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {f.videoEps && f.videoEps.length ? (
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                  <span>حلقات عليها فيديو:</span>
                  {f.videoEps.map((e) => (
                    <Link
                      key={e.id}
                      href={`/series/${e.id}/`}
                      title={e.title || e.id}
                      className="rounded border border-line/70 px-1.5 py-0.5 tabular-nums hover:opacity-80"
                    >
                      {e.title ? e.title : `حلقة ${ar(String(e.n))}`}
                    </Link>
                  ))}
                </p>
              ) : null}
            </article>
          );
        })}
      </section>

      <footer className="card p-4">
        <p className="text-[11px] font-bold text-ink">مصدر كل رقم فوق</p>
        <ul className="mt-2 space-y-1 text-[10px] leading-6 text-muted">
          <li>المولَّد: <span dir="ltr" className="font-mono">{mapData.generated_by}</span> — اشتغل وقت البناء.</li>
          <li>
            المدخلات: {mapData.generated_from.map((s) => (
              <span key={s} dir="ltr" className="font-mono"> {s} </span>
            ))}
          </li>
          <li>
            وقت التوليد: <span dir="ltr" className="font-mono">{generatedAt.toISOString()}</span>
          </li>
          <li>
            المقامات: «مغطّاة بحلقة كاملة» بيتقاس على على {ar(String(t.index_units))} وحدة في
            خطة المنهج؛ «بطاقة» على {ar(String(t.cards))} بطاقة في الفهرس؛ «صفحة حية» = {ar(String(t.episodes))} صفحة
            حلقة + {ar(String(t.index_units))} صفحة وحدة + {ar(String(t.chapter_pages))} صفحة فصل.
          </li>
          <li>
            البوابة: <span dir="ltr" className="font-mono">check-map-fresh</span> بتعيد الحساب من الملفات وتفشل
            لو أي رقم فوق اختلف. أي رقم مش مقاس بيتكتب <span dir="ltr" className="font-mono">NOT_MEASURED</span> مش صفر.
          </li>
        </ul>
      </footer>
    </div>
  );
}
