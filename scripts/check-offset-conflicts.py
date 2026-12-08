#!/usr/bin/env python3
"""فحص التناقض بين صفوف نفس (code, chapter): إزاحتين مختلفتين على مدى متقاطع = فشل.

كل صف في البوابة بيتفحص لوحده، فصفين متناقضين بيعدّوا الاتنين.
الصفوف بتتقارن ببعضها هنا، وبنفرّق:
  contradiction    = إزاحتين مختلفتين، والمدى مش بيفصلهم
  duplicate_exact  = نفس الإزاحة ونفس الدليل حرفيًا (سطر مكرر)
المدى اللي بيفصل: الاتنين مقيسين من الدليل، وغير متقاطعين ⇒ مش تناقض (وثيقة بتتقسّم بمدى).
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
    """مفتاح الفصل: أول رقم (بنقطاته) + حرف عربي/لاتيني ملتصق، بعد شيل الشرح بين قوسين."""
    c = re.sub(r'\([^)]*\)', ' ', ch or '').strip().translate(AR)
    m = re.search(r'\d+(?:\.\d+)*(?:\s*[A-Za-z\u0621-\u064A])?', c)
    if m:
        return re.sub(r'\s+', '', m.group(0))
    m = re.search(r'\b([A-Z])\b', c)
    return m.group(1) if m else c


def rng_of(r, ix):
    if 'anchor_from' not in ix:
        return None
    a = (r[ix['anchor_from']] or '').strip().translate(AR)
    b = (r[ix['anchor_to']] or '').strip().translate(AR)
    if a.isdigit() and b.isdigit():
        return (int(a), int(b))
    return None


def separated(r1, r2):
    if r1 is None or r2 is None:
        return False
    return r1[1] < r2[0] or r2[1] < r1[0]


def main():
    lines = open(PATH, encoding='utf-8-sig').read().split('\n')
    hdr = next(csv.reader([lines[0]]))
    ix = {n: i for i, n in enumerate(hdr)}
    groups = collections.defaultdict(list)
    for ln, line in enumerate(lines[1:], start=2):
        if not line.strip():
            continue
        r = next(csv.reader([line]))
        ch = (r[ix['chapter']] or '').strip()
        code = (r[ix['code']] or '').strip()
        off = offset_of(r[ix['offset']])
        if not ch or off is None:
            continue
        groups[(code, key_of(ch))].append((ln, off, (r[ix['evidence']] or '').strip(), ch, rng_of(r, ix)))

    contra, dup = [], []
    for key, rows in groups.items():
        for i in range(len(rows)):
            for j in range(i + 1, len(rows)):
                a, b = rows[i], rows[j]
                if a[1] == b[1]:
                    if a[2] == b[2] and a[2]:
                        dup.append((key, a, b))
                    continue
                if separated(a[4], b[4]):
                    continue
                contra.append((key, a, b))

    print(f'صفوف بإزاحة محسوبة: {sum(len(v) for v in groups.values())} · مجموعات (code, chapter): {len(groups)}')
    print(f'🔴 contradiction: {len(contra)} · 🟡 duplicate_exact: {len(dup)}')
    seen = set()
    for kind, items in (('contradiction', contra), ('duplicate_exact', dup)):
        for (code, ch), a, b in items:
            if (kind, a[0]) in seen:
                continue
            seen.add((kind, a[0]))
            rt = lambda r: f'{r[4][0]}–{r[4][1]}' if r[4] else 'بلا مدى صفي'
            print(f'  [{kind}] كود {code} · فصل «{ch}»')
            print(f'     L{a[0]}: {a[1]:+d} · مدى {rt(a)} · {a[2][:52]}')
            print(f'     L{b[0]}: {b[1]:+d} · مدى {rt(b)} · {b[2][:52]}')
    return 1 if contra else 0


if __name__ == '__main__':
    sys.exit(main())
