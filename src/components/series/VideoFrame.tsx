"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  /** معرّف يوتيوب (١١ حرف) — المسار المعتمد: الفيديو مستضاف على يوتيوب غير مدرج،
   *  والصفحة بتعرض embed. مفيش ملف mp4 في الشجرة. */
  youtubeId?: string;
  src?: string;
  poster?: string;
  captions?: string;
  label: string;
  note?: string;
  className?: string;
};

/** إطار الفيديو بنسبة الفيديو نفسه (intrinsic). الإطار بيبدأ ١٦:٩ لحد ما الميتاداتا
 *  تجهز، وبعدها بياخد نسبة العرض/الطول الحقيقية من الملف. كده الفيديو العرضي
 *  والطولي بيشتغلوا في نفس المكوّن من غير قص ولا أشرطة سودة.
 *  لو مفيش فيديو لسه، بيفضل واقف بنص حالة — من غير أي زر تشغيل أو مثلث. */
export function VideoFrame({ youtubeId, src, poster, captions, label, note, className = "" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [resumed, setResumed] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);
  const [failed, setFailed] = useState(false);
  const lastSave = useRef(0);
  const storeKey = src ? `majra:video:${src}` : "";

  // استكمال الفيديو من آخر نقطة: بنقرا الموضع المحفوظ على الجهاز أول ما الميتاداتا تجهز،
  // وبنحفظ كل ٥ ثواني من التشغيل. مفيش أي حساب ولا سيرفر — كله على جهاز الطالب.
  useEffect(() => {
    const v = ref.current;
    if (!v || !storeKey) return;
    const restore = () => {
      const w = v.videoWidth;
      const h = v.videoHeight;
      if (w > 0 && h > 0) setRatio(w / h);
      try {
        const raw = localStorage.getItem(storeKey);
        const t = raw ? Number(raw) : 0;
        if (Number.isFinite(t) && t > 5 && v.duration && t < v.duration - 10) {
          v.currentTime = t;
          setResumed(true);
        }
      } catch {}
    };
    const save = () => {
      try {
        if (v.currentTime > 0) localStorage.setItem(storeKey, String(Math.round(v.currentTime)));
      } catch {}
    };
    const onTime = () => {
      const now = Date.now();
      if (now - lastSave.current > 5000) {
        lastSave.current = now;
        save();
      }
    };
    v.addEventListener("loadedmetadata", restore);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("pause", save);
    v.addEventListener("seeked", save);
    v.addEventListener("pagehide", save);
    if (v.readyState >= 1) restore();
    if (v.videoWidth > 0 && v.videoHeight > 0) setRatio(v.videoWidth / v.videoHeight);
    return () => {
      v.removeEventListener("loadedmetadata", restore);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("pause", save);
      v.removeEventListener("seeked", save);
      v.removeEventListener("pagehide", save);
    };
  }, [storeKey]);

  // الفيديو المستضاف على يوتيوب: embed في إطار ١٦:٩. الغلاف والتشغيل من يوتيوب،
  // فمفيش بايت فيديو على الريبو ومفيش سقف حجم.
  if (youtubeId) {
    return (
      <figure className={`card overflow-hidden ${className}`}>
        <div className="relative w-full bg-majra-navy" style={{ aspectRatio: 16 / 9 }}>
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1&playsinline=1`}
            title={label}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
        <figcaption className="border-t border-line px-3 py-2 text-[11px] leading-6 text-muted">
          {note ?? label}
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className={`card overflow-hidden ${className}`}>
      <div className="relative w-full bg-majra-navy" style={{ aspectRatio: ratio }}>
        {src && !failed ? (
          <>
            <video
              ref={ref}
              src={src}
              poster={poster}
              controls
              playsInline
              preload="metadata"
              onError={() => setFailed(true)}
              className="h-full w-full bg-black object-contain"
            >
              {captions ? (
                <track kind="captions" src={captions} srcLang="ar" label="العربي" default />
              ) : null}
            </video>
            {resumed ? (
              <p className="absolute start-3 top-3 rounded-full bg-majra-navy/85 px-2.5 py-1 text-[11px] font-bold text-majra-aqua">
                كملت من آخر نقطة
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
            <p className="max-w-[26ch] text-[12px] font-bold leading-6 text-majra-aqua">
              {failed
                ? "الفيديو مش متاح دلوقتي — الملف مش راجع من مصدره."
                : "الحلقة دي مكتوبة بالنص. الفيديو مش منشور عليها."}
            </p>
          </div>
        )}
      </div>
      <figcaption className="border-t border-line px-3 py-2 text-[11px] leading-6 text-muted">
        {failed ? "الفيديو مش متاح" : src ? note ?? label : "إطار محجوز للفيديو"}
      </figcaption>
    </figure>
  );
}
