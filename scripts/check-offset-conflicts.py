#!/usr/bin/env python3
"""فحص التناقض بين صفوف نفس (code, chapter): إزاحتين مختلفتين = فشل.

كل صف بيتفحص لوحده، فصفين متناقضين بيعدّوا الاتنين. الفحص ده بيقارن الصفوف ببعضها.
"""
import csv, re, sys, collections

PATH = 'docs/page-offsets.csv'
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
F = re.compile(r'^PDF\s*=\s*المطبوع\s*([+−-])\s*(\d+)')
FS = re.compile(r'^PDF\s*=\s*ص\s*([+−-])\s*(\d+)')
P = re.compile(r'PDF\s*(\d+)\s*=\s*ص\s*(?:[A-Za-z][\d\u0660-\u0669]*-|[\d\u0660-\u0669]+-)?([\d\u0660-\u0669]+)')


def offset_of(v):
    v = (v or '').strip().translate(AR)
    if v.lstrip('+-').isdigit():
        return int(v)
    for rx in (F, FS):
        m = rx.match(v)
        if m:
            return (-1 if m.group(1) in '−-' else 1) * int(m.group(2))
    pts = [(int(a), int(b)) for a, b in P.findall(v)]
    offs = {a - b for a, b in pts}
    return offs.pop() if len(offs) == 1 else None


def key_of(ch):
    """مفتاح الفصل: أول رقم أو حرف ملحق في اسم الباب، بعد شيل الشرح بين قوسين."""
    c = re.sub(r'\([^)]*\)', ' ', ch or '').strip().translate(AR)
    m = re.search(r'\d+(?:\.\d+)*', c)
    if m:
        return m.group(0)
    m = re.search(r'ملحق\s*([A-Z])|\b([A-Z])\b', c)
    return (m.group(1) or m.group(2)) if m else c


def main():
    lines = open(PATH, encoding='utf-8-sig').read().split('\n')
    hdr = next(csv.reader([lines[0]]))
    ix = {n: i for i, n in enumerate(hdr)}
    groups = collections.defaultdict(list)
    for ln, line in enumerate(lines[1:], start=2):
        if not line.strip():
            continue
        r = next(csv.reader([line]))
        ch = (r[ix['chapter']] or '').strip().translate(AR)
        code = (r[ix['code']] or '').strip()
        off = offset_of(r[ix['offset']])
        if not ch or off is None:
            continue
        groups[(code, key_of(ch))].append((ln, off, (r[ix['evidence']] or '')[:44], ch))

    bad = [(k, v) for k, v in groups.items() if len({o for _, o, _, _ in v}) > 1]
    print(f'صفوف بإزاحة محسوبة: {sum(len(v) for v in groups.values())} · مجموعات (code, chapter): {len(groups)}')
    print(f'🔴 تناقض: {len(bad)} مجموعة')
    for (code, ch), rows in sorted(bad, key=lambda x: -len(x[1])):
        print(f'  كود {code} · مفتاح الفصل «{ch}» — {len(rows)} صف بقيم مختلفة:')
        for ln, off, ev, raw in rows:
            print(f'     L{ln}: {off:+d}   فصل «{raw[:22]}»   ({ev})')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
