import io
p = '/downloads/majra-platform/src/app/library/page.tsx'
s = io.open(p, encoding='utf-8').read()

a = 'if (!map.has(name)) map.set(name, { name, items: [] as typeof volumes, pages: 0 });'
b = 'if (!map.has(name)) map.set(name, { name, items: [] as typeof volumes, pages: 0, track: v.track ?? "" });'
assert a in s
s = s.replace(a, b)

a2 = '}, new Map<string, { name: string; items: typeof volumes; pages: number }>()),'
b2 = '}, new Map<string, { name: string; items: typeof volumes; pages: number; track: string }>()),'
assert a2 in s
s = s.replace(a2, b2)

a3 = '''            <p className="border-b border-line/70 bg-surface-2/60 px-4 py-2 text-[11px] font-bold text-accent-strong">
              {g.name}'''
b3 = '''            <p className="border-b border-line/70 bg-surface-2/60 px-4 py-2 text-[11px] font-bold text-accent-strong">
              {g.track ? (
                <Link href={`/library/${g.track}/`} className="hover:underline">
                  {g.name}
                </Link>
              ) : (
                g.name
              )}'''
assert a3 in s
s = s.replace(a3, b3)
io.open(p, 'w', encoding='utf-8').write(s)
print('library page ok')
