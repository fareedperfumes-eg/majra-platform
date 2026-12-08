#!/usr/bin/env python3
"""إعادة تسمية page_from/page_to → file_page_from/file_page_to، وإضافة anchor_from/anchor_to على مستوى الصف.

مدى الصف = أصغر وأكبر صفحة ملف مذكورة صريحًا في عمود `evidence` (مثال: «PDF 131 = 3-1 · PDF 139 = 3-9» ⇒ 131–139).
لو الدليل مش فيه صفحة ملف صريحة، العمودين يفضلوا فاضيين — مش يتعمّروا بمدى الملف.
dry-run افتراضي؛ --apply للكتابة.
"""
import csv, re, sys, collections

PATH = 'docs/page-offsets.csv'
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
REN = {'page_from': 'file_page_from', 'page_to': 'file_page_to'}
NEW = ['anchor_from', 'anchor_to', 'anchor_kind']
# صفحة ملف مذكورة صريحًا: «PDF 131» أو «PDF 131–139» أو «PDF 1–4»
PDFNUM = re.compile(r'PDF\s*(\d+)\s*(?:[–—-]\s*(\d+))?')


def ranges_from_evidence(ev):
    """مدى صفي بس لما الدليل يذكر حدين. حد واحد = نقطة (point)، والعمودين يفضلوا فاضيين."""
    ev = (ev or '').translate(AR)
    pages = []
    for a, b in PDFNUM.findall(ev):
        pages.append(int(a))
        if b:
            pages.append(int(b))
    if not pages:
        return None, None, ''
    if len(pages) == 1:
        return None, None, 'point'
    return min(pages), max(pages), 'range'


def main(apply=False):
    raw = open(PATH, encoding='utf-8-sig', newline='').read()
    rows = list(csv.reader(raw.splitlines()))
    hdr, body = rows[0], [r for r in rows[1:] if r]
    hdr = [REN.get(h, h) for h in hdr]
    ix = {n: i for i, n in enumerate(hdr)}
    for n in NEW:
        if n not in hdr:
            hdr.append(n)
            for r in body:
                r.append('')
    ix = {n: i for i, n in enumerate(hdr)}
    print(f'الترويسة بعد التسمية: {len(hdr)} عمود · صفوف: {len(body)}')
    print('  ', ','.join(hdr[-5:]))

    got = 0
    empty_reasons = collections.Counter()
    for r in body:
        f, t, kind = ranges_from_evidence(r[ix['evidence']])
        r[ix['anchor_kind']] = kind
        if f is None:
            r[ix['anchor_from']] = ''
            r[ix['anchor_to']] = ''
            ev = (r[ix['evidence']] or '').strip()
            if kind == 'point':
                empty_reasons['دليل بحد واحد (point)'] += 1
            else:
                empty_reasons['دليل فاضي' if not ev else 'دليل بلا صفحة ملف صريحة'] += 1
        else:
            r[ix['anchor_from']] = str(f)
            r[ix['anchor_to']] = str(t)
            got += 1
    print(f'صفوف بمدى مقيس من الدليل: {got} · بلا مدى: {len(body)-got} ({dict(empty_reasons)})')

    import io
    buf = io.StringIO(newline='')
    w = csv.writer(buf, lineterminator='\n')
    w.writerow(hdr)
    w.writerows(body)
    text = buf.getvalue()
    if apply:
        open(PATH, 'w', encoding='utf-8', newline='').write(text)
        print('✅ اتكتب')
    else:
        print('(dry-run — استخدم --apply)')



if __name__ == '__main__':
    main('--apply' in sys.argv)
