import pymupdf
d = pymupdf.open('/downloads/Flood_Encyclopedia_Vol1_cmapfix_d20c160bbbd1-34dcf063.pdf')
print('toc', len(d.get_toc()))
for pg in (1, 2, 3):
    t = d[pg].get_text()[:300].replace('\n', ' | ')
    print(pg, repr(t[:260]))
