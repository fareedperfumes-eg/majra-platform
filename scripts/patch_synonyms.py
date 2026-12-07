import io
p = '/downloads/majra-platform/src/components/search/SearchClient.tsx'
s = io.open(p, encoding='utf-8').read()

# 1) استيراد القائمة + حساب المرادفات المقترحة
s = s.replace('import { ar } from "@/lib/ar";',
              'import { ar } from "@/lib/ar";\nimport { SYNONYMS } from "@/data/synonyms";', 1)

old_hits = '''  const hits = useMemo(() => {'''
new_hits = '''  // مرادفات مقترحة: بنقول للمستخدم «جرّب كذا كمان»، مش بندمج النتايج في صمت.
  const suggestions = useMemo(() => {
    const nq = bare(norm(q));
    if (!nq) return [];
    const out: string[] = [];
    for (const word of nq.split(" ").filter(Boolean)) {
      for (const alt of SYNONYMS[word] ?? []) if (!out.includes(alt)) out.push(alt);
    }
    return out.slice(0, 4);
  }, [q]);

  const hits = useMemo(() => {'''
assert old_hits in s
s = s.replace(old_hits, new_hits, 1)

# 2) عرض التنبيه قبل قائمة النتايج
old_render = '''      {all ? (
        <p className="text-[12px] text-muted">'''
new_render = '''      {suggestions.length && !HAS_DIGITS.test(q) ? (
        <div className="card border-s-2 border-s-accent/60 p-3 text-[12px] leading-8 text-ink">
          <p className="font-bold">جرّب كذا كمان</p>
          <p className="mt-0.5 text-muted">
            الكلمة اللي كتبتها مش بالضرورة هي اللي في الكتاب. دي كلمات قريبة منها:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setQ(w)}
                className="chip hover:text-accent"
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {all ? (
        <p className="text-[12px] text-muted">'''
assert old_render in s
s = s.replace(old_render, new_render, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
