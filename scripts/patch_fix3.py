import io, re

# 1) الماستر: نسخة مجمعة، مش مجلد مستقل
p = '/downloads/majra-platform/src/data/volumes.ts'
s = io.open(p, encoding='utf-8').read()
old = 'title: { ar: "الماستر: سبعة مجلدات في ملف واحد", en: "Master: all seven volumes in one file" },'
new = 'title: { ar: "نسخة مجمعة من المجلدات ١–٧", en: "Master: all seven volumes in one file" },'
assert old in s
io.open(p, 'w', encoding='utf-8').write(s.replace(old, new))

# 2) فصول الفيضان: عناوين الفصول بس، بلا أرقام ملزوقة ولا بنود فرعية
q = '/downloads/majra-platform/scripts/build-floods-chapters.py'
t = io.open(q, encoding='utf-8').read()
t = t.replace('        m = re.match(r"^(.*?)\\.(\\d{1,2})$", l)',
              '        # الفصل = عنوان + ".N" (رقم واحد). البند الفرعي ".N.M" بيتشال.\n        m = re.match(r"^(.*[^\\d\\.])\\.(\\d{1,2})$", l)')
t = t.replace('        title, num = m.group(1).strip(), int(m.group(2))',
              '        title, num = m.group(1).strip(), int(m.group(2))\n        title = re.sub(r"\\s*\\d+$", "", title).strip()')
io.open(q, 'w', encoding='utf-8').write(t)

# 3) شارة «قيد الفهرسة» من غير تكرار
r = '/downloads/majra-platform/src/app/library/[series]/page.tsx'
u = io.open(r, encoding='utf-8').read()
old3 = '''                {readerId && !indexed.has(v.id) ? (
                  <span className="chip text-muted" title="فهرس كلمات هذا المجلد لسه ما وصلش — الصفحات تُقرأ لكنها مش قابلة للبحث">
                    قيد الفهرسة · اقرأ
                  </span>
                ) : null}'''
new3 = '''                {readerId && !indexed.has(v.id) ? (
                  <span className="chip text-muted" title="فهرس كلمات هذا المجلد لسه ما وصلش — الصفحات تُقرأ لكنها مش قابلة للبحث">
                    قيد الفهرسة
                  </span>
                ) : null}'''
assert old3 in u
u = u.replace(old3, new3)
u = u.replace('''                    {readerId && !indexed.has(v.id) ? " · قيد الفهرسة" : ""}''', '')
io.open(r, 'w', encoding='utf-8').write(u)
print('ok')
