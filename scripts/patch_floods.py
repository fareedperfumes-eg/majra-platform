import io

# 1) build-search: دمج فصول الفيضان المستخرجة من الفهرس المطبوع
p = '/downloads/majra-platform/scripts/build-search.mjs'
s = io.open(p, encoding='utf-8').read()
old = """let chapterIndex = {};
try {
  chapterIndex = JSON.parse(read("src/data/volume-chapters.json"));
} catch (e) {
  console.warn("تخطي فهارس المجلدات", e.message.slice(0, 60));
}"""
new = """let chapterIndex = {};
try {
  chapterIndex = JSON.parse(read("src/data/volume-chapters.json"));
} catch (e) {
  console.warn("تخطي فهارس المجلدات", e.message.slice(0, 60));
}
// فصول مجلدات الفيضان: من صفحة الفهرس المطبوعة، بعد التحقق من إزاحة الصفحة.
try {
  Object.assign(chapterIndex, JSON.parse(read("src/data/volume-chapters-floods.json")));
} catch (e) {
  console.warn("تخطي فهارس الفيضان", e.message.slice(0, 60));
}"""
assert old in s
io.open(p, 'w', encoding='utf-8').write(s.replace(old, new))

# 2) صفحة الموسوعة: دمج الفيضان + حالة «قيد الفهرسة»
q = '/downloads/majra-platform/src/app/library/[series]/page.tsx'
t = io.open(q, encoding='utf-8').read()

t = t.replace(
    'import chapterIndex from "@/data/volume-chapters.json";',
    'import chapterIndex from "@/data/volume-chapters.json";\nimport floodChapters from "@/data/volume-chapters-floods.json";\nimport fs from "node:fs";\nimport path from "node:path";',
)
t = t.replace(
    'const CHAPTERS = chapterIndex as Record<string, { n: number; ar: string; page: number }[]>;',
    '''const CHAPTERS = { ...(chapterIndex as Record<string, { n: number; ar: string; page: number }[]>), ...(floodChapters as Record<string, { n: number; ar: string; page: number }[]>) };

// المجلدات اللي فهرس صفحاتها لسه ما وصلش: بنكتب حالتها «قيد الفهرسة» صريح.
function indexedVolumeIds(): Set<string> {
  try {
    const dir = path.join(process.cwd(), "content/search-index");
    return new Set(fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl")).map((f) => f.replace(/\\.jsonl$/, "")));
  } catch {
    return new Set();
  }
}''',
)
t = t.replace(
    '  const items = volumes.filter((v) => trackOf(v) === track).sort((a, b) => a.n - b.n);',
    '  const items = volumes.filter((v) => trackOf(v) === track).sort((a, b) => a.n - b.n);\n  const indexed = indexedVolumeIds();',
)
t = t.replace(
    '''                    {VOLUME_STATUS_LABEL[v.status]}
                  </p>''',
    '''                    {VOLUME_STATUS_LABEL[v.status]}
                    {readerId && !indexed.has(v.id) ? " · قيد الفهرسة" : ""}
                  </p>''',
)
t = t.replace(
    '''                {readerId ? (
                  <Link href={`/read/${readerId}/p/1/`} className="chip hover:text-accent">
                    اقرأ المجلد
                  </Link>
                ) : (
                  <span className="chip text-muted">غير متاح للقراءة</span>
                )}''',
    '''                {readerId && !indexed.has(v.id) ? (
                  <span className="chip text-muted" title="فهرس كلمات هذا المجلد لسه ما وصلش — الصفحات تُقرأ لكنها مش قابلة للبحث">
                    قيد الفهرسة · اقرأ
                  </span>
                ) : null}
                {readerId ? (
                  <Link href={`/read/${readerId}/p/1/`} className="chip hover:text-accent">
                    اقرأ المجلد
                  </Link>
                ) : (
                  <span className="chip text-muted">غير متاح للقراءة</span>
                )}''',
)
io.open(q, 'w', encoding='utf-8').write(t)
print('ok')
