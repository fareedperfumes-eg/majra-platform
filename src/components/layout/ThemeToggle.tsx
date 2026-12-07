"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Skin = "majra" | "papyrus" | "studio" | "custom";
type Theme = "light" | "dark";
type Custom = { accent: string; page: string; ink: string; surface: string; font: string };

const SKIN_KEY = "majra:skin";
const CUSTOM_KEY = "majra:custom";
const THEME_KEY = "majra:theme";
const FONT_KEY = "majra:font";

const PRESETS: { id: Skin; label: string; hint: string }[] = [
  { id: "majra", label: "الهوية", hint: "كحلي · فيروزي · ذهبي" },
  { id: "papyrus", label: "ورق", hint: "دافي وهادئ للقراءة" },
  { id: "studio", label: "استوديو", hint: "غامق · أكوا" },
  { id: "custom", label: "حسب اختيارك", hint: "أنت اللي تختار الألوان" },
];

const DEFAULTS: Custom = { accent: "#17B8B3", page: "#F1F6F8", ink: "#0B1F33", surface: "#FFFFFF", font: "cairo" };

const FONTS: { id: string; label: string; stack: string }[] = [
  { id: "cairo", label: "Cairo", stack: '"Cairo", system-ui, sans-serif' },
  { id: "tajawal", label: "Tajawal", stack: '"Tajawal", system-ui, sans-serif' },
  { id: "plex", label: "IBM Plex Sans Arabic", stack: '"IBM Plex Sans Arabic", "Cairo", system-ui, sans-serif' },
  { id: "kufi", label: "Noto Kufi Arabic", stack: '"Noto Kufi Arabic", "Cairo", system-ui, sans-serif' },
  { id: "readex", label: "Readex Pro", stack: '"Readex Pro", "Cairo", system-ui, sans-serif' },
  { id: "system", label: "خط النظام", stack: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
];

function rgbOf(hex: string): number[] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [0, 0, 0];
}

function luminance(hex: string): number {
  const [r, g, b] = rgbOf(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function applyCustomVars(c: Custom) {
  const root = document.documentElement;
  const pairs: [string, string][] = [
    ["--accent", c.accent],
    ["--page", c.page],
    ["--ink", c.ink],
    ["--surface", c.surface],
  ];
  for (const [name, value] of pairs) {
    root.style.setProperty(name, value);
    root.style.setProperty(`${name}-rgb`, rgbOf(value).join(" "));
  }
  const font = FONTS.find((f) => f.id === c.font) ?? FONTS[0];
  root.style.setProperty("--font-arabic", font.stack);
  root.style.setProperty("--font-display", font.stack);
}

function clearCustomVars() {
  const root = document.documentElement;
  for (const name of ["--accent", "--page", "--ink", "--surface", "--font-arabic", "--font-display"]) {
    root.style.removeProperty(name);
    root.style.removeProperty(`${name}-rgb`);
  }
}

export function ThemeToggle() {
  const [open, setOpen] = useState(false);
  const [skin, setSkin] = useState<Skin>("majra");
  const [theme, setTheme] = useState<Theme>("light");
  const [custom, setCustom] = useState<Custom>(DEFAULTS);
  const [note, setNote] = useState("");
  const [mounted, setMounted] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const savedSkin = (localStorage.getItem(SKIN_KEY) || "majra") as Skin;
      if (PRESETS.some((p) => p.id === savedSkin)) setSkin(savedSkin);
      const raw = localStorage.getItem(CUSTOM_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Custom>;
        setCustom({ ...DEFAULTS, ...parsed });
      }
    } catch {
      /* التخزين مقفول: بنكمل بالافتراضي */
    }
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    setMounted(true);
  }, []);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const applySkin = useCallback((next: Skin, nextCustom: Custom) => {
    setSkin(next);
    document.documentElement.dataset.skin = next === "custom" ? "custom" : next;
    try {
      localStorage.setItem(SKIN_KEY, next);
    } catch {
      /* تجاهل */
    }
    if (next === "custom") applyCustomVars(nextCustom);
    else clearCustomVars();
  }, []);

  const applyTheme = (next: Theme) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* تجاهل */
    }
  };

  /** أي لون بيغيّر النص لو التباين قلّ عن 4.5:1 — الصفحة ما توصلش لحالة مش مقروءة. */
  const updateCustom = (patch: Partial<Custom>) => {
    const merged = { ...custom, ...patch };
    let adjusted = "";
    if (contrast(merged.ink, merged.page) < 4.5) {
      const light = "#FFFFFF";
      const dark = "#0B1F33";
      merged.ink = contrast(light, merged.page) >= contrast(dark, merged.page) ? light : dark;
      adjusted = "عدّلت لون النص عشان يبان — التباين كان أقل من 4.5:1.";
    }
    setCustom(merged);
    setNote(adjusted);
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(merged));
    } catch {
      /* تجاهل */
    }
    if (skin === "custom") applyCustomVars(merged);
  };

  const reset = () => {
    setCustom(DEFAULTS);
    setNote("");
    try {
      localStorage.removeItem(CUSTOM_KEY);
    } catch {
      /* تجاهل */
    }
    applySkin("majra", DEFAULTS);
  };

  const isDark = theme === "dark";
  const ratioNow = contrast(custom.ink, custom.page);

  return (
    <div className="relative" ref={wrap}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="الثيم والألوان"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="الثيم والألوان"
        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface text-ink transition-colors hover:border-line-strong hover:text-accent-strong"
      >
        {mounted && isDark ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
            <path
              d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="الثيم والألوان"
          className="absolute end-0 z-50 mt-2 w-[min(92vw,20rem)] rounded-xl border border-line bg-surface p-3 shadow-lg"
        >
          <p className="text-[11px] font-bold text-ink">الشكل</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applySkin(p.id, custom)}
                aria-pressed={skin === p.id}
                className={`rounded-lg border p-2 text-start text-[11px] leading-5 transition-colors ${
                  skin === p.id ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface-2 text-muted hover:border-line-strong"
                }`}
              >
                <span className="block font-bold text-ink">{p.label}</span>
                <span className="block text-[10px]">{p.hint}</span>
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
            <span className="text-[11px] text-ink">الوضع الليلي</span>
            <button
              type="button"
              onClick={() => applyTheme(isDark ? "light" : "dark")}
              aria-pressed={isDark}
              className="rounded-md border border-line bg-surface-2 px-2 py-1 text-[11px] text-ink"
            >
              {isDark ? "شغال" : "مقفول"}
            </button>
          </div>

          {skin === "custom" ? (
            <div className="mt-3 space-y-2 border-t border-line pt-2">
              {(
                [
                  ["accent", "الأساسي (أزرار وروابط)"],
                  ["page", "الخلفية"],
                  ["ink", "النص"],
                  ["surface", "الكروت"],
                ] as [keyof Custom, string][]
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-2 text-[11px] text-ink">
                  <span className="truncate">{label}</span>
                  <span className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={String(custom[key])}
                      onChange={(e) => updateCustom({ [key]: e.target.value } as Partial<Custom>)}
                      aria-label={label}
                      className="h-7 w-8 cursor-pointer rounded border border-line bg-surface"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={String(custom[key])}
                      onChange={(e) => {
                        const v = e.target.value.trim();
                        if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v)) updateCustom({ [key]: v } as Partial<Custom>);
                      }}
                      aria-label={`${label} — كود اللون`}
                      className="num w-[5.6rem] rounded border border-line bg-surface-2 px-1.5 py-1 font-mono text-[10px] text-ink"
                    />
                  </span>
                </label>
              ))}
              <label className="flex items-center justify-between gap-2 text-[11px] text-ink">
                <span>الخط</span>
                <select
                  value={custom.font}
                  onChange={(e) => updateCustom({ font: e.target.value })}
                  className="rounded border border-line bg-surface-2 px-1.5 py-1 text-[11px] text-ink"
                >
                  {FONTS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="num text-[10px] text-muted" dir="rtl">
                التباين الحالي: {ratioNow.toFixed(2)}:1 {ratioNow >= 4.5 ? "✓" : "✗"}
              </p>
              {note ? <p className="text-[10px] leading-5 text-warn">{note}</p> : null}
            </div>
          ) : null}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
            <button type="button" onClick={reset} className="text-[11px] text-muted underline">
              إرجاع للافتراضي
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-line bg-surface-2 px-2 py-1 text-[11px] text-ink">
              تم
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
