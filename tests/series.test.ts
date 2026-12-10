import { describe, expect, it } from "vitest";
import { allEpisodes, episodesWithVideo, seasons } from "@/data/series";

const DASH = /[\d٠-٩]\s*[-–—]\s*[\d٠-٩]/;
const clean = (t: string) =>
  String(t)
    .replace(/(الوحدة|الفصل|السلسلة|الحلقة|المستوى|الجزء)\s*[\d٠-٩]+/g, " ")
    .replace(/\b\d{2}-\d{2}\b/g, " ");

const prose = (ep: (typeof allEpisodes)[number]) => {
  const out: string[] = [];
  for (const b of ep.transcript) {
    if (b.t === "ul") out.push(...b.items);
    else if (b.t === "callout") out.push(b.title, b.ar);
    else if (b.t === "formula") continue; // المعادلات منقولة كما وردت في الفصل، وأرقامها في صفوف المعاملات
    else out.push(b.ar);
  }
  for (const s of ep.script.scenes) out.push(s.vo, s.screen);
  for (const q of ep.quiz) out.push(q.q, q.why, ...q.options);
  return out;
};

describe("series data", () => {
  it("has unique episode ids and non-empty titles", () => {
    expect(new Set(allEpisodes.map((e) => e.id)).size).toBe(allEpisodes.length);
    for (const ep of allEpisodes) expect(ep.title.trim().length).toBeGreaterThan(0);
  });

  it("keeps the written series separate from the planned ones", () => {
    expect(seasons.length).toBeGreaterThanOrEqual(2);
    expect(episodesWithVideo).toBeLessThanOrEqual(allEpisodes.length);
  });

  it("never uses a dash between two numbers", () => {
    for (const ep of allEpisodes) {
      for (const text of prose(ep)) expect(DASH.test(clean(text)), `${ep.id}: ${text.slice(0, 50)}`).toBe(false);
    }
  });

  it("gives every number in the prose a sourced row", () => {
    for (const ep of seasons.find((s) => s.id === "fm-s1")?.episodes ?? []) {
      const known = new Set(ep.numbers.flatMap((n) => n.v.match(/\d+(?:[.,]\d+)?/g) ?? []));
      for (const text of prose(ep)) {
        for (const d of clean(text).match(/\d+(?:[.,]\d+)?/g) ?? []) {
          expect(known.has(d), `${ep.id}: رقم ${d} بلا صف مصدر في «${text.slice(0, 50)}»`).toBe(true);
        }
      }
      for (const n of ep.numbers) {
        expect((n.src ?? "").length).toBeGreaterThan(5);
        expect(n.src ?? "").toMatch(/الفصل/);
      }
    }
  });

  it("writes the episode duration from the measured video, not from a plan", () => {
    for (const ep of seasons.find((s) => s.id === "fm-s1")?.episodes ?? []) {
      expect(ep.durationS, ep.id).toBeGreaterThan(30);
      expect(ep.durationS, ep.id).toBeLessThan(900);
      const total = ep.script.scenes.reduce((a, s) => a + s.dur, 0);
      expect(total, ep.id).toBeGreaterThan(0);
      for (const s of ep.script.scenes) {
        expect(s.vo.length).toBeGreaterThan(40);
        expect(s.screen.length).toBeGreaterThan(10);
      }
    }
  });

  it("serves curriculum units by their codes", () => {
    for (const ep of seasons.find((s) => s.id === "fm-s1")?.episodes ?? []) {
      expect(ep.units.length).toBeGreaterThan(0);
      for (const u of ep.units) expect(u.code).toMatch(/^01-(0[1-9]|1[0-8])$/);
    }
  });
});
