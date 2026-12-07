import io
p = '/downloads/majra-platform/scripts/build-search.mjs'
s = io.open(p, encoding='utf-8').read()

anchor = """try {
  const topics = JSON.parse(read("src/data/topics-index.json"));"""
assert anchor in s

block = """// فهارس صفحات المجلدات: كلمات كل صفحة، والنتيجة بتفتح صورة الصفحة في القارئ.
// النص ده للبحث بس — مبيتعرضش كنص صفحة في أي مكان.
try {
  const dir = "content/search-index";
  if (fs.existsSync(path.join(ROOT, dir))) {
    let pageRows = 0;
    for (const f of fs.readdirSync(path.join(ROOT, dir))) {
      if (!f.endsWith(".jsonl")) continue;
      const volumeId = f.replace(/\\.jsonl$/, "");
      const vol = (volumes ?? []).find((v) => v.id === volumeId);
      const readerId = READERS[volumeId] ?? volumeId;
      if (!vol) {
        console.warn("فهرس مجلد بلا سجل", volumeId);
        continue;
      }
      const lines = read(path.join(dir, f)).split("\\n");
      for (const line of lines) {
        if (!line.trim()) continue;
        let row;
        try {
          row = JSON.parse(line);
        } catch {
          continue;
        }
        const page = Number(row.p);
        if (!page) continue;
        // الغلاف بلا رقم مطبوع: بنعرض رقم PDF. غير كده الرقم المطبوع زي ما هو من الملف.
        const shown = row.pp === null || row.pp === undefined ? page : Number(row.pp);
        pageRows++;
        items.push({
          title: `صفحة ${shown} · ${String(vol.title?.ar ?? "").slice(0, 60)}`,
          sub: `مجلد · ${vol.series?.ar ?? ""}`,
          url: `/read/${readerId}/p/${page}/`,
          kind: "صفحة",
          keys: String((row.kw ?? []).join(" ")).replace(NO_DIGITS, " ").replace(/\\s+/g, " ").trim().slice(0, 400),
        });
      }
    }
    console.log("صفحات المجلدات المفهرسة:", pageRows);
  }
} catch (e) {
  console.warn("تخطي فهارس الصفحات", e.message.slice(0, 70));
}

"""
s = s.replace(anchor, block + anchor, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
