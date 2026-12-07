"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDateAr } from "@/lib/format";

/**
 * بوابة التخصص — سلوك track-gate.html منقولًا كما هو (بلا صفحته):
 * التخصص مقفول لحد ما يخلص الطالب المسار الأساسي، أو يفتحه مشرف بطلب.
 * الحالة بتتخزن في المتصفح (localStorage) زي ما كانت في المصدر،
 * لأن المنصة لسه بلا حسابات؛ أول ما تيجي الحسابات بتتقرأ من نفس المكان.
 */
const NS = "majra:gate:v1";

type Req = { trackId: string; note: string; at: number };

function read(): { requests: Req[]; open: string[] } {
  try {
    const raw = localStorage.getItem(NS);
    if (!raw) return { requests: [], open: [] };
    const d = JSON.parse(raw);
    return { requests: d.requests ?? [], open: d.open ?? [] };
  } catch {
    return { requests: [], open: [] };
  }
}
function write(d: { requests: Req[]; open: string[] }) {
  try {
    localStorage.setItem(NS, JSON.stringify(d));
  } catch {}
}

export default function TrackGate({ trackId, name }: { trackId: string; name: string }) {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Req | null>(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const d = read();
    setOpen(d.open.includes(trackId));
    setPending(d.requests.find((r) => r.trackId === trackId) ?? null);
    setReady(true);
  }, [trackId]);

  const ask = () => {
    if (!note.trim()) {
      setMsg("اكتب سطر واحد: ليه محتاج التخصص ده؟");
      return;
    }
    const d = read();
    const req: Req = { trackId, note: note.trim(), at: Date.now() };
    d.requests = [...d.requests.filter((r) => r.trackId !== trackId), req];
    write(d);
    setPending(req);
    setMsg("");
  };

  if (!ready) return null;

  if (open) {
    return (
      <p className="mt-3 rounded-md border border-majra-turquoise/40 bg-surface-2 px-3 py-2 text-[11px] font-semibold text-accent-strong">
        مفتوح — المسار الأساسي مكتمل.
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-md border border-line bg-surface-2/60 p-3">
      <p className="flex items-center gap-2 text-[11px] font-bold text-ink">
        <span aria-hidden className="text-majra-gold">
          ●
        </span>
        التخصص مقفول
      </p>
      <p className="mt-1 text-[11px] leading-6 text-muted">
        {name} مقفول لحد ما تخلص المسار الأساسي، أو يفتحه لك مشرف بطلب. ده نفس شرط البوابة في
        النسخة الأصلية.
      </p>
      {pending ? (
        <p className="mt-2 text-[11px] text-accent-strong">
          طلبك معلّق من {formatDateAr(pending.at)} ومستني قرار مشرف.
        </p>
      ) : (
        <div className="mt-2 space-y-2">
          <label htmlFor={`gate-${trackId}`} className="block text-[11px] font-semibold text-muted">
            ليه محتاج التخصص ده؟
          </label>
          <input
            id={`gate-${trackId}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="سطر واحد"
            className="w-full rounded-md border border-line bg-surface px-2 py-1.5 text-[12px] text-ink outline-none focus:border-accent"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={ask}
              className="rounded-md border border-accent px-2.5 py-1 text-[11px] font-bold text-accent-strong hover:bg-accent-soft"
            >
              اطلب فتح التخصص
            </button>
            <Link href="/lessons/" className="text-[11px] font-semibold text-muted hover:underline">
              أو ابدأ بالمسار الأساسي
            </Link>
          </div>
          {msg ? <p className="text-[11px] text-warn">{msg}</p> : null}
        </div>
      )}
    </div>
  );
}
