import io
p = '/downloads/majra-platform/scripts/build-search.mjs'
s = io.open(p, encoding='utf-8').read()

old = """const add = (title, sub, url, kind, keys = "") => {
  if (!title) return;
  items.push({ title: String(title), sub: sub ? String(sub) : "", url, kind, keys: String(keys).slice(0, 400) });
};"""
new = """const NO_DIGITS = /[0-9\\u0660-\\u0669\\u06f0-\\u06f9]+/g;
const add = (title, sub, url, kind, keys = "") => {
  if (!title) return;
  // قاعدة الفهرس: مفيش أرقام فيه خالص — لا في العنوان ولا في المفاتيح.
  items.push({
    title: String(title).replace(NO_DIGITS, " ").replace(/\\s+/g, " ").trim(),
    sub: sub ? String(sub).replace(NO_DIGITS, " ").replace(/\\s+/g, " ").trim() : "",
    url,
    kind,
    keys: String(keys).replace(NO_DIGITS, " ").replace(/\\s+/g, " ").trim().slice(0, 400),
  });
};"""
assert old in s
s = s.replace(old, new)

oldv = """    for (const c of v.chapters ?? []) {"""
newv = """    for (const c of chaptersOf(v)) {"""
assert oldv in s
s = s.replace(oldv, newv)

oldv2 = """const volumes = fromTs("src/data/volumes.ts", "volumes");"""
newv2 = """// فصول المجلدات: من إشارات ملف الـPDF نفسه (scripts/build-volume-chapters.py)،
// وإلا من السجل اليدوي لو الإشارات مش موجودة.
let chapterIndex = {};
try {
  chapterIndex = JSON.parse(read("src/data/volume-chapters.json"));
} catch (e) {
  console.warn("تخطي فهارس المجلدات", e.message.slice(0, 60));
}
const chaptersOf = (v) => (chapterIndex[v.id]?.length ? chapterIndex[v.id] : (v.chapters ?? []));

const volumes = fromTs("src/data/volumes.ts", "volumes");"""
assert oldv2 in s
s = s.replace(oldv2, newv2)
io.open(p, 'w', encoding='utf-8').write(s)
print('build-search ok')
