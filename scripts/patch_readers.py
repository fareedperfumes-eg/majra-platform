import io
p = '/downloads/majra-platform/scripts/build-search.mjs'
s = io.open(p, encoding='utf-8').read()

old = """const volumes = fromTs("src/data/volumes.ts", "volumes");
if (Array.isArray(volumes)) {
  for (const v of volumes) {
    // مدخل المجلد بيفتح أول صفحة فيه في القارئ.
    add(v.title?.ar, `مجلد · ${v.series?.ar ?? ""}`, `/read/${v.id}/p/1/`, "مجلد", `${v.track ?? ""} ${v.series?.en ?? ""}`);
    // وكل فصل مدخل لوحده، بيفتح صورة صفحته في القارئ.
    for (const c of chaptersOf(v)) {
      add(c.ar, `${v.title?.ar ?? ""} · الفصل ${c.n}`, `/read/${v.id}/p/${c.page}/`, "فصل", `${v.series?.ar ?? ""} ${v.track ?? ""}`);
    }
  }
}"""
new = """const volumes = fromTs("src/data/volumes.ts", "volumes");

// رابط القارئ بيستخدم معرّف القارئ (ports-1) مش معرّف المجلد (vol-ports-1).
const READERS = {};
try {
  const rs = read("src/data/readers.ts");
  const re = /id:\\s*"([^"]+)"[\\s\\S]{0,200}?volumeId:\\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(rs))) READERS[m[2]] = m[1];
} catch (e) {
  console.warn("تخطي القرّاء", e.message.slice(0, 60));
}
const readUrl = (volumeId, page) => (READERS[volumeId] ? `/read/${READERS[volumeId]}/p/${page}/` : null);

if (Array.isArray(volumes)) {
  for (const v of volumes) {
    // مدخل المجلد بيفتح أول صفحة فيه في القارئ، وإلا صفحة موسوعته.
    add(
      v.title?.ar,
      `مجلد · ${v.series?.ar ?? ""}`,
      readUrl(v.id, 1) ?? `/library/${v.track ?? ""}/`,
      "مجلد",
      `${v.track ?? ""} ${v.series?.en ?? ""}`,
    );
    // وكل فصل مدخل لوحده، بيفتح صورة صفحته في القارئ.
    for (const c of chaptersOf(v)) {
      const url = readUrl(v.id, c.page);
      if (!url) continue;
      add(c.ar, `${v.title?.ar ?? ""} · الفصل ${c.n}`, url, "فصل", `${v.series?.ar ?? ""} ${v.track ?? ""}`);
    }
  }
}"""
assert old in s
s = s.replace(old, new)

s = s.replace('const readerId = READERS[volumeId] ?? volumeId;', 'const readerId = READERS[volumeId];')
s = s.replace('      if (!vol) {\n        console.warn("فهرس مجلد بلا سجل", volumeId);\n        continue;\n      }',
              '      if (!vol || !readerId) {\n        console.warn("فهرس مجلد بلا سجل أو بلا قارئ", volumeId);\n        continue;\n      }')
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
