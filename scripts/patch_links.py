import io

# 1) صفحة الحلقة: الوحدة بقت لينك على مكانها في المسار
p = '/downloads/majra-platform/src/app/series/[episode]/page.tsx'
s = io.open(p, encoding='utf-8').read()
old = '''            {ep.units.map((u) => (
              <li key={u.code} className="flex flex-wrap items-baseline gap-2">
                <span className="num rounded bg-majra-navy px-1.5 py-0.5 font-mono text-[10px] font-bold text-majra-aqua" dir="ltr">{u.code}</span>
                <span>{u.title}</span>
                {u.part ? <span className="chip border-warn/40 bg-warn/10 text-warn">جزئي</span> : null}
              </li>
            ))}'''
new = '''            {ep.units.map((u) => (
              <li key={u.code} className="flex flex-wrap items-baseline gap-2">
                <span className="num rounded bg-majra-navy px-1.5 py-0.5 font-mono text-[10px] font-bold text-majra-aqua" dir="ltr">{u.code}</span>
                <Link href={`/curriculum/#u-${u.code}`} className="text-ink underline decoration-dotted hover:text-accent-strong">
                  {u.title}
                </Link>
                <span className="text-[10px] text-muted">في المسار</span>
                {u.part ? <span className="chip border-warn/40 bg-warn/10 text-warn">جزئي</span> : null}
              </li>
            ))}'''
assert old in s
s = s.replace(old, new)
if 'import Link from "next/link";' not in s:
    s = s.replace('import type { Metadata } from "next";', 'import type { Metadata } from "next";\nimport Link from "next/link";', 1)
io.open(p, 'w', encoding='utf-8').write(s)

# 2) صفحة المنهج: لكل وحدة معرّف، ولو فيه حلقة بتخدمها يبان لينك الحلقة
q = '/downloads/majra-platform/src/app/curriculum/page.tsx'
t = io.open(q, encoding='utf-8').read()

old2 = '''                      {s.units.map((u, i) => (
                        <li key={`${s.n}-${i}`} className="flex gap-2">
                          <span className="num font-mono text-[10px] text-muted">{i + 1}.</span>
                          <span>{u}</span>
                        </li>
                      ))}'''
new2 = '''                      {s.units.map((u, i) => {
                        const code = `${s.n}-${String(i + 1).padStart(2, "0")}`;
                        const eps = episodesByUnit.get(code) ?? [];
                        return (
                          <li key={`${s.n}-${i}`} id={`u-${code}`} className="flex flex-wrap gap-2 scroll-mt-24">
                            <span className="num font-mono text-[10px] text-muted">{i + 1}.</span>
                            <span>{u}</span>
                            {eps.map((e) => (
                              <Link
                                key={e.id}
                                href={`/series/${e.id}/`}
                                className="chip hover:text-accent"
                                title="الحلقة اللي بتشرح الوحدة دي"
                              >
                                حلقة: {e.title}
                              </Link>
                            ))}
                          </li>
                        );
                      })}'''
assert old2 in t
t = t.replace(old2, new2)

# خريطة الوحدات ← الحلقات، من بيانات السلاسل نفسها
anchor = 'export default function'
idx = t.find(anchor)
assert idx > 0
helper = '''const episodesByUnit = (() => {
  const map = new Map<string, { id: string; title: string }[]>();
  for (const season of seasons) {
    for (const ep of season.episodes ?? []) {
      for (const u of ep.units ?? []) {
        const list = map.get(u.code) ?? [];
        list.push({ id: ep.id, title: ep.title });
        map.set(u.code, list);
      }
    }
  }
  return map;
})();

'''
t = t[:idx] + helper + t[idx:]

if 'from "@/data/series"' not in t:
    t = t.replace('import { ar } from "@/lib/ar";', 'import { ar } from "@/lib/ar";\nimport { seasons } from "@/data/series";', 1)
if 'import Link from "next/link";' not in t:
    t = t.replace('import { ar } from "@/lib/ar";', 'import { ar } from "@/lib/ar";\nimport Link from "next/link";', 1)
io.open(q, 'w', encoding='utf-8').write(t)
print('ok')
