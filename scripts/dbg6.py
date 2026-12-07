import pymupdf, re
p = "/downloads/Flood_Encyclopedia_Vol2_edda962ccdf7-c6c48444.pdf"
d = pymupdf.open(p)
for i in range(1, 4):
    t = d[i].get_text()
    print("=== page", i + 1)
    print("\n".join([l for l in t.split("\n") if l.strip()][:24]))
