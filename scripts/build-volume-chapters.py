"""يبني جرد فصول كل مجلد من إشارات (bookmarks) ملف الـPDF نفسه.
الناتج: src/data/volume-chapters.json — { volumeId: [ {n, ar, page} ] }
كل صفحة هنا مقيسة من الملف: صفحة الإشارة كما هي في الـPDF (١ = الغلاف).
"""
import json, re, os, sys
import pymupdf

ROOT = "/downloads/majra-platform"
src = open(f"{ROOT}/src/data/volumes.ts", encoding="utf-8").read()

# id + file من سجل المجلدات
vols = []
for m in re.finditer(r'id: "([^"]+)"[\s\S]*?file: (null|"([^"]*)")', src):
    vols.append((m.group(1), m.group(3)))

SKIP = ("الغلاف", "المحتويات", "محتويات", "فهرس", "Cover", "الظهار", "الإهداء", "شكر")

out = {}
missing = []
for vid, fname in vols:
    if not fname:
        continue
    stem = os.path.splitext(fname)[0]
    cands = [f for f in os.listdir("/downloads") if f.endswith(".pdf") and f.startswith(stem)]
    if not cands:
        cands = [f for f in os.listdir("/downloads") if f == fname]
    if not cands:
        missing.append((vid, fname))
        continue
    path = os.path.join("/downloads", cands[0])
    doc = pymupdf.open(path)
    toc = doc.get_toc()
    chapters = []
    for lvl, title, page in toc:
        t = title.strip().replace("\u200f", "").replace("\u200e", "")
        if lvl != 1:
            continue
        if any(sk in t for sk in SKIP):
            continue
        chapters.append({"ar": t, "page": int(page)})
    if chapters:
        out[vid] = [{"n": i + 1, "ar": c["ar"], "page": c["page"]} for i, c in enumerate(chapters)]
    print(vid, fname[:40], "chapters", len(chapters))
    doc.close()

json.dump(out, open(f"{ROOT}/src/data/volume-chapters.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("volumes with chapters:", len(out), "total chapters:", sum(len(v) for v in out.values()))
if missing:
    print("missing files:", missing)
