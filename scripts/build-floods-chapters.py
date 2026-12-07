"""يستخرج فصول مجلدات الفيضان من صفحة الفهرس المطبوعة، ويتحقق من الإزاحة
بمطابقة عنوان الفصل مع نص الصفحة الفعلية. لو الإزاحة مش ثابتة، مبيخرجش أسماء.
"""
import json, os, re, sys
import pymupdf

ROOT = "/downloads/majra-platform"
FILES = {
    "vol-floods-1": "Flood_Encyclopedia_Vol1_cmapfix_d20c160bbbd1-34dcf063.pdf",
    "vol-floods-2": "Flood_Encyclopedia_Vol2_edda962ccdf7-c6c48444.pdf",
    "vol-floods-3": "Flood_Encyclopedia_Vol3_cmapfix_2d844ff01098-98f4f213.pdf",
    "vol-floods-4": "Flood_Encyclopedia_Vol4_cmapfix_728f748b5414-30735752.pdf",
    "vol-floods-5": "Flood_Encyclopedia_Vol5_0c58cf48-de58984d.pdf",
}

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def norm(s):
    s = s.translate(AR_DIGITS)
    s = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", s)
    s = s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"[^\w\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def toc_chapters(doc):
    """يقرأ صفحات الفهرس (أول ٦ صفحات) ويطلع (رقم الفصل، العنوان، الصفحة المطبوعة)."""
    text = ""
    for i in range(0, min(6, doc.page_count)):
        text += doc[i].get_text() + "\n"
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    out = []
    for i, l in enumerate(lines):
        # الفصل = عنوان + ".N" (رقم واحد). البند الفرعي ".N.M" بيتشال.
        m = re.match(r"^(.*[^\d\.])\.(\d{1,2})$", l)
        if not m:
            continue
        title, num = m.group(1).strip(), int(m.group(2))
        title = re.sub(r"\s*\d+$", "", title).strip()
        # بعد العنوان بييجي رقم الصفحة المطبوعة في السطر اللي بعده
        if i + 1 >= len(lines):
            continue
        nxt = lines[i + 1].strip().translate(AR_DIGITS)
        if not re.match(r"^\d{1,3}$", nxt):
            continue
        out.append({"n": num, "ar": title, "printed": int(nxt)})
    # نطفي التكرار ونرتب
    seen, chapters = set(), []
    for c in out:
        if c["n"] in seen:
            continue
        seen.add(c["n"])
        chapters.append(c)
    return chapters


def find_offset(doc, chapters, probes=3):
    """إزاحة ثابتة: PDF page = printed + off."""
    scores = {}
    for off in range(-4, 5):
        ok = 0
        for c in chapters[: max(probes, 3)]:
            pg = c["printed"] + off
            if pg < 1 or pg > doc.page_count:
                continue
            t = norm(doc[pg - 1].get_text())
            words = [w for w in norm(c["ar"]).split() if len(w) > 2][:6]
            if words and sum(1 for w in words if w in t) >= max(2, len(words) // 2):
                ok += 1
        scores[off] = ok
    best = max(scores, key=lambda k: scores[k])
    return (best, scores[best]) if scores[best] >= probes else (None, scores[best])


result = {}
report = []
for vid, fname in FILES.items():
    path = os.path.join("/downloads", fname)
    if not os.path.exists(path):
        report.append((vid, "ملف مفقود", 0, None))
        continue
    doc = pymupdf.open(path)
    chs = toc_chapters(doc)
    off, ok = find_offset(doc, chs)
    report.append((vid, f"{len(chs)} فصل من الفهرس المطبوع", ok, off))
    if chs and off is not None:
        result[vid] = [{"n": c["n"], "ar": c["ar"], "page": c["printed"] + off} for c in chs]
    doc.close()

for r in report:
    print(*r)
print("مجلدات اعتمدت:", list(result.keys()))
json.dump(result, open(f"{ROOT}/src/data/volume-chapters-floods.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
