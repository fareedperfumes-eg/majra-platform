import pymupdf, re
for name in ["Flood_Encyclopedia_Vol2_edda962ccdf7-c6c48444.pdf",
             "Flood_Encyclopedia_Vol3_cmapfix_2d844ff01098-98f4f213.pdf"]:
    d = pymupdf.open("/downloads/" + name)
    txt = "\n".join(d[i].get_text() for i in range(1, min(7, d.page_count)))
    lines = [l.strip() for l in txt.split("\n") if l.strip()]
    print("==", name[:24], "lines", len(lines))
    ch = [l for l in lines if "الفصل" in l]
    print("chapter-word lines:", ch[:6])
    # سطور تنتهي برقم صحيح مجرد بعد عنوان (x.1)
    top = [l for l in lines if re.search(r"[^\d]\.1$", l)]
    print("x.1 lines:", top[:6])
