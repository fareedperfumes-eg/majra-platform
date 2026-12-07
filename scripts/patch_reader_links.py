import io, re

# 1) القارئ: اسم الصورة بلا أصفار (الملفات اسمها p-9.webp مش p-09.webp)
p = '/downloads/majra-platform/src/app/read/[id]/p/[n]/page.tsx'
s = io.open(p, encoding='utf-8').read()
s = s.replace('  const pad = String(page).padStart(2, "0");\n', '')
s = s.replace('src={`${BASE}/read/${r.id}/p-${pad}.webp`}', 'src={`${BASE}/read/${r.id}/p-${page}.webp`}')
assert 'p-${page}.webp' in s
io.open(p, 'w', encoding='utf-8').write(s)

# 2) أسماء ملفات الفيضان في السجل لازم تطابق الملفات المنشورة فعلاً
q = '/downloads/majra-platform/src/data/volumes.ts'
t = io.open(q, encoding='utf-8').read()
fixes = {
    'Flood_Encyclopedia_Vol1_cmapfix.pdf': 'Flood_Encyclopedia_Vol1.pdf',
    'Flood_Encyclopedia_Vol3_cmapfix.pdf': 'Flood_Encyclopedia_Vol3.pdf',
    'Flood_Encyclopedia_Vol4_cmapfix.pdf': 'Flood_Encyclopedia_Vol4.pdf',
}
for a, b in fixes.items():
    assert a in t, a
    t = t.replace(a, b)
io.open(q, 'w', encoding='utf-8').write(t)
print('ok')
