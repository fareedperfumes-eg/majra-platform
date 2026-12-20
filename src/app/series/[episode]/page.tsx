import type { Metadata } from "next";
import Link from "next/link";
import { iso } from "@/lib/bidi";
import { notFound } from "next/navigation";
import { allEpisodes, episodeById, seasonOf } from "@/data/series";
import { seriesVideo, seriesPoster } from "@/data/series-videos";
import { unitExplainers } from "@/data/unit-explainers";
import { VideoFrame } from "@/components/series/VideoFrame";
import { ar } from "@/lib/ar";
import { formatClock } from "@/lib/format";
import { richText } from "@/components/series/RichText";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function generateStaticParams() {
  // نفس تقسيم البناء: BUILD_SHARD="i/n" بيقلّم على شريحة، والـURLs ما بتتغيّرش.
  const m = /^(\d+)\/(\d+)$/.exec(String(process.env.BUILD_SHARD || "").trim());
  const eps = m ? allEpisodes.filter((_, i) => i % Number(m[2]) === Number(m[1]) - 1) : allEpisodes;
  return eps.map((ep) => ({ episode: ep.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ episode: string }> }): Promise<Metadata> {
  const { episode } = await params;
  const ep = episodeById(episode);
  return ep ? { title: ep.title, description: `الحلقة ${ep.n}: ${ep.title}` } : { title: "حلقة" };
}

function renderScreen(text: string) {
  const parts = text.split(/lim_\{([^}]*)\}/g);
  if (parts.length === 1) return iso(text);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="mx-1 inline-flex flex-col items-center align-middle leading-none">
        <span className="text-[11px] font-bold">lim</span>
        <span className="mt-0.5 text-[8.5px]">{iso(part)}</span>
      </span>
    ) : (
      <span key={i}>{iso(part)}</span>
    )
  );
}

export default async function EpisodePage({ params }: { params: Promise<{ episode: string }> }) {
  const { episode } = await params;
  const ep = episodeById(episode);
  if (!ep) notFound();
  const season = seasonOf(ep.id);
  // التنقّل بترقيم الوحدة جوه السلسلة، مش بترتيب اللي موجود على الموقع.
  // لو الوحدة اللي قبلها أو بعدها مش مكتوبة لسه، مفيش وصلة أصلاً — مفيش وصلة أحسن من وصلة غلط.
  const siblings = [...(season ? season.episodes : allEpisodes)].sort((a, b) => a.n - b.n);
  // ١٧ ديسمبر ٢٠٢٦: الجار بيتحدد بموضعه في الترتيب مش بـ n±1.
  // سلسلة فيها فجوة في الترقيم (hs-s1: مفيش 16) كانت بتخلّي الحلقة 15 تقول «آخر حلقة منشورة»
  // و17 موجودة بعدها. الترتيب هو المرجع، مش الحساب.
  const idx = siblings.findIndex((e) => e.id === ep.id);
  const prevEp = idx > 0 ? siblings[idx - 1] : null;
  const nextEp = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
  const fromEp = ep.comes_from ?? (prevEp ? { series: "", ep: prevEp.n, title: prevEp.title } : null);
  const toEp = ep.leads_to ?? (nextEp ? { series: "", ep: nextEp.n, title: nextEp.title } : null);
  const fromId = ep.comes_from ? `${ep.comes_from.series}-e${ep.comes_from.ep}` : (prevEp ? prevEp.id : null);
  const toId = ep.leads_to ? `${ep.leads_to.series}-e${ep.leads_to.ep}` : (nextEp ? nextEp.id : null);
  // فيديو الحلقة بقى YouTube ID (content/series/videos.json) — مستضاف غير مدرج على يوتيوب،
  // والصفحة بتعرض embed. مفيش ملف mp4 في الشجرة: سقف Pages للموقع والبطاقات والصور بس.
  const ownYoutubeId = seriesVideo(ep.id);
  const ownPoster = seriesPoster(ep.id);
  // ep.video بياخد شكلين: مسار محلي قديم (بيتخدم من /legacy) أو URL كامل على release.
  // الاتنين لازم يشتغلوا — gw-s1 e1..e3 مسارهم محلي، والباقي من releases/download.
  const isAbsUrl = (u: string) => /^https?:\/\//.test(u);
  const videoSrc = ep.video
    ? isAbsUrl(ep.video) ? ep.video : `${BASE}/legacy/${ep.video}`
    : "";
  // البوستر بياخد نفس الشكلين: مسار محلي قديم (بيتخدم من /legacy) أو URL كامل على release
  // (thumbs-v2: فريم من الفيديو نفسه). من غير الشرط ده الـURL المطلق بيتحول لمسار جوّه /legacy.
  const posterSrc = ownPoster
    ? ownPoster
    : ep.poster
      ? isAbsUrl(ep.poster) ? ep.poster : `${BASE}/legacy/${ep.poster}`
      : undefined;
  const scenes = ep.script?.scenes ?? [];
  // صفوف وثيقتها مش في المكتبة: بتتعرض بحالة معلنة (اسم الوثيقة + إنها مش عندنا)،
  // وبتتحسب دَينًا معلنًا — مش مسنودًا بمصدر.
  const unheldCount = (ep.numbers ?? []).filter((n) => n.type === "source_unheld").length;

  return (
    <article className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/series/" className="hover:text-accent">السلاسل</Link>
          {season ? <> · {season.title}</> : null}
          {season && season.curriculum && season.curriculum !== season.title ? <> · {season.curriculum}</> : null}
        </p>
        <h1 className="section-title mt-1 flex items-baseline gap-2">
          <span className="num shrink-0 rounded bg-majra-navy px-1.5 py-0.5 font-mono text-[11px] font-bold text-majra-aqua" title="رقم الحلقة">{ar(ep.n)}</span>
          <span>{iso(ep.title)}</span>
        </h1>
        <p className="mt-2 text-[12px] text-muted">
          مدة الفيديو {ar(formatClock(ep.durationS))} · {ar(ep.material.length)} مادة من الفهرس
          {ep.topic ? <> · <Link href={`/topic/${ep.topic}/`} className="link-underline">الموضوع <span className="font-mono" dir="ltr">{ep.topic}</span></Link></> : null}
        </p>
      </header>

      <nav aria-label="مسار الحلقة في السلسلة" className="card p-3">
        <div className="flex flex-wrap items-stretch gap-2 text-[12px] leading-7">
          <div className="min-w-0 w-full rounded-md border border-line bg-surface-2 px-3 py-2 sm:w-auto">
            <p className="eyebrow">جاي من</p>
            {fromEp && fromId ? (
              <Link href={`/series/${fromId}/`} className="link-underline">
                <span className="num font-mono text-[11px] text-muted">{ar(fromEp.ep)}</span> {iso(fromEp.title)}
              </Link>
            ) : (
              <span className="font-semibold text-muted">بداية السلسلة</span>
            )}
          </div>
          <span aria-hidden className="hidden self-center px-1 text-lg font-bold text-accent-strong sm:block">←</span>
          <div className="min-w-0 w-full rounded-md bg-majra-navy px-3 py-2 text-majra-aqua sm:w-auto">
            <p className="eyebrow text-majra-aqua/80">الحلقة دي</p>
            <p className="font-bold leading-7">
              <span className="num me-1 inline-block shrink-0 rounded bg-majra-aqua/20 px-1 font-mono text-[10px] align-middle text-majra-aqua" title="رقم الحلقة">{ar(ep.n)}</span>
              <span className="block">{iso(ep.title)}</span>
            </p>
          </div>
          <span aria-hidden className="hidden self-center px-1 text-lg font-bold text-accent-strong sm:block">←</span>
          <div className="min-w-0 w-full rounded-md border border-line bg-surface-2 px-3 py-2 sm:w-auto">
            <p className="eyebrow">رايح لـ</p>
            {toEp && toId ? (
              <Link href={`/series/${toId}/`} className="link-underline">
                <span className="num font-mono text-[11px] text-muted">{ar(toEp.ep)}</span> {iso(toEp.title)}
              </Link>
            ) : (
              <span className="font-semibold text-muted">آخر حلقة منشورة</span>
            )}
          </div>
        </div>
      </nav>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href={`/series/${ep.id}/cards/`} className="chip inline-flex items-center gap-1">
          اقرأها بطاقات
        </Link>
      </div>
      <VideoFrame
        className="mx-auto mb-4 w-full max-w-4xl"
        youtubeId={ownYoutubeId}
        src={videoSrc || undefined}
        poster={posterSrc}
        label={`فيديو الحلقة ${ep.n}: ${ep.title}`}
        note="فيديو الحلقة — بيتشغّل من زر التشغيل، والصوت من زر المتصفح."
      />
      {ep.idea ? (
        <section className="card mb-4 border-s-2 border-s-accent/50 p-4">
          <p className="eyebrow">فكرة الحلقة</p>
          <p className="mt-1 text-[13px] leading-8 text-ink">{iso(ep.idea)}</p>
        </section>
      ) : null}
      {ep.videos.length ? (
        <figure className="card overflow-hidden">
          <div className="relative aspect-video w-full bg-majra-navy">
            <iframe
              className="absolute inset-0 h-full w-full"
              src={`https://www.youtube-nocookie.com/embed/${ep.videos[0].id}?rel=0&modestbranding=1&playsinline=1`}
              title={ep.videos[0].title || `فيديو الحلقة ${ep.n}`}
              loading="lazy"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
          <figcaption className="p-3">
            <p className="text-[11px] leading-6 text-muted">{iso(ep.videos[0].title)}</p>
            {ep.videos.length > 1 ? (
              <ul className="mt-2 space-y-1">
                {ep.videos.slice(1).map((v) => (
                  <li key={v.id}>
                    <a className="text-[11px] text-majra-aqua underline" href={`https://www.youtube-nocookie.com/embed/${v.id}`} target="_blank" rel="noreferrer">
                      فيديو إضافي: {iso(v.title)}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </figcaption>
        </figure>
      ) : null}


      {ep.units.length ? (
        <section className="card p-4">
          <h2 className="font-display text-[14px] font-bold text-ink">الوحدات اللي الحلقة بتخدمها</h2>
          <ul className="mt-2 space-y-1 text-[12px] leading-7 text-muted">
            {ep.units.map((u) => (
              <li key={u.code} className="flex flex-wrap items-baseline gap-2">
                <Link href={`/unit/${u.code}/`} className="num rounded bg-majra-navy px-1.5 py-0.5 font-mono text-[10px] font-bold text-majra-aqua hover:bg-accent-strong" dir="ltr">{u.code}</Link>
                <Link href={`/curriculum/#u-${u.code}`} className="text-ink underline decoration-dotted [text-underline-offset:3px] [text-decoration-thickness:1px] hover:text-accent-strong">
                  {iso(u.title)}
                </Link>
                <span className="text-[10px] text-muted">في المسار</span>
                {u.part_status ? <span className="chip border-warn/40 bg-warn/10 text-warn">جزئي</span> : null}
                {unitExplainers[u.code] ? (
                  <Link href={`/unit/${u.code}/#extra`} className="text-[11px] font-bold text-accent-strong hover:underline">
                    شرح إضافي على الوحدة
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-4">
        {ep.transcript.map((block, i) => {
          if (block.t === "h") {
            return <h2 key={i} className="font-display text-base font-bold text-ink">{iso(block.ar)}</h2>;
          }
          if (block.t === "ul") {
            return (
              <ul key={i} className="list-inside list-disc space-y-1 text-[12.5px] leading-8 text-muted">
                {block.items.map((item, j) => <li key={j}>{richText(item)}</li>)}
              </ul>
            );
          }
          if (block.t === "formula") {
            return (
              <figure key={i} className="card bg-surface-2 p-4">
                <div className="space-y-1 text-center font-mono text-[13px] text-ink" dir="ltr">
                  {block.lines.map((l, j) => <div key={j}>{l}</div>)}
                </div>
                {block.note ? <figcaption className="mt-2 text-[11.5px] leading-7 text-muted">{iso(block.note)}</figcaption> : null}
              </figure>
            );
          }
          if (block.t === "callout") {
            return (
              <aside key={i} className="card border-s-2 border-s-warn/60 p-4">
                <p className="text-[12px] font-bold text-warn">{iso(block.title)}</p>
                <p className="mt-1 text-[12px] leading-8 text-muted">{richText(block.ar)}</p>
              </aside>
            );
          }
          return <p key={i} className="text-[12.5px] leading-8 text-muted">{richText(block.ar)}</p>;
        })}
      </section>

      <nav aria-label="التنقل بين الحلقات" className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-[12px]">
        {prevEp ? (
          <Link href={`/series/${prevEp.id}/`} className="link-underline">→ السابقة: {iso(prevEp.title)}</Link>
        ) : (
          <span className="text-muted">دي أول حلقة في السلسلة</span>
        )}
        {nextEp ? (
          <Link href={`/series/${nextEp.id}/`} className="link-underline">التالية: {iso(nextEp.title)} ←</Link>
        ) : (
          <span className="text-muted">دي آخر حلقة منشورة</span>
        )}
      </nav>

      {ep.rules?.length ? (
        <section className="card overflow-hidden">
          <div className="border-b border-line bg-surface-2 px-4 py-3">
            <h2 className="font-display text-lg font-bold text-ink">قواعد الحلقة ومصادرها</h2>
            <p className="text-[11px] leading-6 text-muted">
              الحلقة دي مبنية على قواعد وأبعاد وتصنيفات منقولة من المصدر، وكل صف جنبه صفحته المطبوعة.
              أرقام الصفحات هي أرقام الصفحات المطبوعة في المرجع. الصفوف اللي صياغتها مننا ومش نقل حرفي متعلّم عليها «صياغة تعليمية».
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11.5px]">
              <thead>
                <tr className="border-b border-line text-start text-[11px] text-muted">
                  <th className="px-3 py-2 text-start font-normal">القاعدة كما في المصدر</th>
                  <th className="whitespace-nowrap px-3 py-2 text-start font-normal">الصفحة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {ep.rules.map((r, i) => {
                  // رقم الصفحة = آخر رقم في النمط، مش أوله:
                  // «ص7.1-260» ← 260 · «ص7.1-259…288» ← 259 (بداية المدى) · «ص24» ← 24
                  // خانة الصفحة: الرمز زي ما هو في المصدر، بفرق واحد:
                  // «10-5» و«17–19» = فصل-صفحة أو مدى صفحات ← الرمز كامل.
                  // «7.1-259» = قسم-صفحة ← الصفحة بس (259).
                  // «634-1.4» = صفحة-قسم ← الصفحة بس (634).
                  // أي شكل تاني (زي «6-5…6-6») بيتعرض زي ما هو، من غير قاعدة مخترعة.
                  const code = (() => {
                    const m = r.src.match(/ص\s*([\u0660-\u0669\d][\u0660-\u0669\d.\-–—…]*)/);
                    if (!m) return null;
                    const tok = m[1].replace(/[.\-–—…]+$/, "");
                    const parts = tok.split(/[-–—]/);
                    if (parts.length === 2) {
                      const [a, b] = parts;
                      if (a.includes(".") && !b.includes(".")) return b;
                      if (b.includes(".") && !a.includes(".")) return a;
                    }
                    return tok;
                  })();
                  return (
                    <tr key={i}>
                      <td className="px-3 py-2 leading-7 text-ink">
                        {iso(r.rule)}
                        <span className="mt-1 block text-[10.5px] leading-5 text-muted">{iso(r.src)}</span>
                        {r.phrasing === "own" && r.basis ? <span className="mt-1 block text-[10.5px] leading-5 text-muted">{iso(r.basis)}</span> : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-ink">{r.phrasing === "own" ? <span>صياغة تعليمية</span> : code ? <>ص <span dir="ltr">{code}</span></> : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {ep.numbers.length ? (
        <section className="card overflow-hidden">
          <div className="border-b border-line bg-surface-2 px-4 py-3">
            <h2 className="font-display text-lg font-bold text-ink">أرقام الحلقة ومصادرها</h2>
            <p className="text-[11px] leading-6 text-muted">
              كل رقم في الحلقة له صف هنا، ومرجعه الكامل: المجلد والفصل واسم المثال المحلول اللي الرقم مطبوع فيه، والصفحة المطبوعة.
              أرقام الصفحات هي أرقام الصفحات المطبوعة في المرجع.
              {unheldCount ? ` في ${unheldCount} صف الوثيقة نفسها مش في المكتبة — مكتوب اسمها في عمود المصدر، والصف محسوب دَينًا معلنًا مش مسنودًا بمصدر.` : ""}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11.5px]">
              <thead>
                <tr className="border-b border-line text-start text-[11px] text-muted">
                  <th className="px-3 py-2 text-start font-normal">القيمة</th>
                  <th className="px-3 py-2 text-start font-normal">أين تظهر</th>
                  <th className="px-3 py-2 text-start font-normal">المصدر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {ep.numbers.map((n, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-ink" dir="ltr">{n.v}</td>
                    <td className="px-3 py-2 leading-6 text-muted">{iso(n.what)}</td>
                    <td className="px-3 py-2 leading-6 text-muted">
                      {n.type === "source_unheld" ? (
                        <>
                          <span className="me-1 rounded bg-surface-2 px-1 py-0.5 text-[10px] text-muted">
                            الوثيقة مش في المكتبة
                          </span>
                          {iso(String(n.src ?? "").split("—").slice(0, 2).join("—").trim())}
                        </>
                      ) : n.unverified ? (
                        <>
                          <span className="me-1 rounded bg-surface-2 px-1 py-0.5 text-[10px] text-muted">مصدر غير متحقق</span>
                          {iso(String(n.src ?? "").split(/—\s*ص/)[0].trim())}
                        </>
                      ) : (
                        iso(n.src ?? (n.type === "given" ? "معطى توضيحي، اختيار الكاتب" : n.type === "derived" ? "ناتج حساب من خطوات الحلقة" : n.type === "own" ? "مثال من عندنا، صفر نقل من المصدر" : "—"))
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {ep.sources?.length ? (
        <section
          className="card p-4"
          data-sources-block
          data-src-codes={ep.sources.map((s) => s.label).join(",")}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">مصادر الحلقة</h2>
            <p className="text-[11px] text-muted">
              {ar(ep.sources.length)} وثيقة · الاسم من السجل، مش من نص الإسناد
            </p>
          </div>
          <ul className="mt-3 space-y-2">
            {ep.sources.map((s) => (
              <li key={s.label} className="rounded-lg border border-line/70 p-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted" dir="ltr">{s.label}</span>
                  <span className="text-[12.5px] font-bold text-ink">{iso(s.title || "—")}</span>
                  {s.pages.length ? <span className="text-[11px] text-muted">ص {s.pages.join(" · ")}</span> : null}
                  {s.status === "UNRESOLVED" ? (
                    <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold text-accent-strong">
                      الكود مش مسجل في أي سجل
                    </span>
                  ) : s.mismatch ? (
                    <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold text-accent-strong">
                      الربط مش متطابق
                    </span>
                  ) : null}
                </div>
                {s.mismatch ? (
                  <p className="mt-1 text-[11.5px] leading-7 text-ink">
                    <span className="font-bold">النص بيقول: </span>
                    <bdi dir="ltr">{iso(s.free)}</bdi>
                    <span className="font-bold"> · السجل بيقول: </span>
                    <bdi dir="ltr">{iso(s.title)}</bdi>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {scenes.length ? (
        <section className="card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ink">سكربت الفيديو</h2>
            <p className="text-[11px] text-muted">
              {ar(scenes.length)} مشاهد · {ar(formatClock(ep.durationS))} فيديو
            </p>
          </div>
          <ol className="mt-3 space-y-3">
            {scenes.map((s) => (
              <li key={s.n} className="rounded-lg border border-line/70 p-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="num rounded bg-majra-navy px-1.5 py-0.5 font-mono text-[10px] font-bold text-majra-aqua">{ar(s.n)}</span>
                  {/* رقم المشهد كان معروضًا كـ«ثانية» وهو مش ثواني: مجموع مشاهد gw-s1-e1 = 420 والمدة المقيسة 85.4 ث. مش ثواني ومش كلمات (النسبة ~2.5 كلمة/وحدة). الرقم غير المقيس بيتشال بدل ما يتعرض بلقب غلط؛ المدة الكلية من video.json. */}
                </div>
                <p className="mt-1.5 text-[12.5px] leading-8 text-ink">{iso(s.vo)}</p>
                <p className="mt-1 text-[11.5px] leading-7 text-muted">
                  <span className="font-bold text-accent-strong">على الشاشة: </span>
                  {renderScreen(s.screen)}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {ep.quiz.length ? (
        <section className="card p-4">
          <h2 className="font-display text-lg font-bold text-ink">أسئلة آخر الحلقة</h2>
          <ol className="mt-3 space-y-2">
            {ep.quiz.map((q, i) => (
              <li key={i}>
                <details className="rounded-lg border border-line/70 px-3 py-2">
                  <summary className="cursor-pointer text-[12.5px] font-semibold leading-8 text-ink">
                    {ar(i + 1)}. {iso(q.q)}
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {q.options.map((o, j) => (
                      <li key={j} className={`text-[12px] leading-7 ${j === q.a ? "font-bold text-accent-strong" : "text-muted"}`}>
                        {j === q.a ? "✓ " : "· "}
                        {iso(o)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11.5px] leading-7 text-muted">
                    <span className="font-bold text-ink">ليه: </span>
                    {iso(q.why)}
                  </p>
                </details>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {ep.material.length ? (
        <section className="card p-4">
          <h2 className="font-display text-[14px] font-bold text-ink">المادة المقروءة لهذه الحلقة</h2>
          <ul className="mt-2 space-y-1 text-[12px] text-muted">
            {ep.material.map((m) => (
              <li key={`${m.n ?? m.doc ?? m.title}`}>
                {m.n != null && m.source_verified === true ? (
                  <span className="font-mono text-[10px]" dir="ltr">#{m.n}</span>
                ) : m.doc ? (
                  <span className="text-[10px] text-muted" dir="rtl">
                    {m.doc}
                    {m.doc_section ? <span className="block text-[10px] opacity-80">{m.doc_section}</span> : null}
                  </span>
                ) : m.n != null ? (
                  <span className="text-[10px] text-muted">رقم الصفحة مش متحقق — مش معروض</span>
                ) : (
                  <span className="text-[10px] text-muted">وثيقة غير متاحة</span>
                )}{" "}
                {iso(m.title)}
                {m.topic ? (
                  <> · <Link href={`/topic/${m.topic}/`} className="link-underline font-mono text-[10px]" dir="ltr">{m.topic}</Link></>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav className="flex flex-wrap items-center gap-2 border-t border-line pt-4 text-[12px]">
        {prevEp ? (
          <Link
            href={`/series/${prevEp.id}/`}
            className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 font-semibold text-ink transition-colors hover:border-accent hover:text-accent-strong"
          >
            → السابقة: {iso(prevEp.title)}
          </Link>
        ) : null}
        {nextEp ? (
          <Link
            href={`/series/${nextEp.id}/`}
            className="ms-auto inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 font-semibold text-ink transition-colors hover:border-accent hover:text-accent-strong"
          >
            التالية: {iso(nextEp.title)} ←
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
