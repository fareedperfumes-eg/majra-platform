import io
p = '/downloads/majra-platform/src/app/library/[series]/page.tsx'
s = io.open(p, encoding='utf-8').read()
old = '''                {readerId ? (
                  <Link href={`/read/${readerId}/p/1/`} className="chip hover:text-accent">
                    اقرأ المجلد
                  </Link>
                ) : (
                  <span className="chip text-muted">غير متاح للقراءة</span>
                )}'''
new = '''                {readerId ? (
                  <Link href={`/read/${readerId}/p/1/`} className="chip hover:text-accent">
                    اقرأ المجلد
                  </Link>
                ) : v.file ? (
                  // المجلد المجمَّع مش قارئ: زرار التنزيل بس.
                  <a href={`${BASE}/files/${v.file}`} className="chip hover:text-accent" download>
                    تنزيل (PDF)
                  </a>
                ) : (
                  <span className="chip text-muted">غير متاح للقراءة</span>
                )}'''
assert old in s
io.open(p, 'w', encoding='utf-8').write(s.replace(old, new))
print('ok')
