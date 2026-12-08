#!/usr/bin/env python3
"""يصلّح ٦ صفوف مزحولة بأعمدة سليمة (offset == evidence، وchapter مش فاضي).

  L52 كود 162 : chapter فيه اسم ملف كروب  -> chapter فاضي، offset = +5 من النقط، اسم الملف في note
  L19/24/25/30/31 : chapter فيه قيمة الإزاحة -> الإزاحة تنزل لـoffset، chapter يبقى فاضي

الإزاحة مش تقديرية: بتتحسب من نقط القياس في evidence، وبتتقارن بالقيمة المكتوبة في chapter.
أي عدم تطابق = توقف.
"""
import csv, io, re, sys

PATH = 'docs/page-offsets.csv'
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
PAIR = re.compile(r'PDF\s*(\d+)\s*=\s*ص\s*(?:[A-Za-z][\d\u0660-\u0669]*-|[\d\u0660-\u0669]+-)?([\d\u0660-\u0669]+)')
STATED = re.compile(r'^PDF\s*=\s*المطبوع\s*([+−-])\s*(\d+)$|^صفر$')


def derive(ev):
    pairs = [(int(a), int(b.translate(AR))) for a, b in PAIR.findall(ev or '')]
    offs = {a - b for a, b in pairs}
    return offs.pop() if len(offs) == 1 else None


def stated(ch):
    ch = (ch or '').strip()
    if ch == 'صفر':
        return 0
    m = STATED.match(ch)
    if m and m.group(1):
        return (-1 if m.group(1) in '−-' else 1) * int(m.group(2))
    return None


def main(apply=False):
    lines = open(PATH, encoding='utf-8-sig').read().split('\n')
    header = next(csv.reader([lines[0]]))
    ix = {n: i for i, n in enumerate(header)}
    out, changes = [lines[0]], []
    for ln, line in enumerate(lines[1:], start=2):
        if not line.strip():
            out.append(line)
            continue
        row = next(csv.reader([line]))
        off, ev, ch = (row[ix['offset']] or '').strip(), (row[ix['evidence']] or '').strip(), (row[ix['chapter']] or '').strip()
        filelike = bool(re.search(r'\.pdf', ch))
        # صف مزحول = offset==evidence، وchapter إما اسم ملف أو قيمة إزاحة. غير كده شكل سليم (chapter وصف).
        if not (off and off == ev and ch and (filelike or stated(ch) is not None)):
            out.append(line)
            continue
        val = derive(ev)
        said = stated(ch)
        if said is None and filelike:
            said = val  # chapter فيه اسم ملف، مفيش قيمة مكتوبة نقارن بها
        if val is None or said is None or val != said:
            print(f'FAIL L{ln}: calc={val} stated={said} — مش هكتب تخمين')
            return 1
        row[ix['offset']] = '+%d' % val
        row[ix['chapter']] = ''
        if re.search(r'\.pdf', ch):
            note = row[ix['note']] or ''
            row[ix['note']] = (note + ' | ' if note else '') + 'ملف الكروب: ' + ch
        buf = io.StringIO()
        csv.writer(buf, lineterminator='').writerow(row)
        out.append(buf.getvalue())
        changes.append((ln, row[ix['code']], ch[:34], '+%d' % val))

    print('rows to fix:', len(changes))
    for c in changes:
        print(f'  L{c[0]:>3} كود {c[1]:>4} · chapter «{c[2]}» -> «» · offset <- {c[3]}')
    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش.')
        return 0
    open(PATH, 'w', encoding='utf-8', newline='').write('\n'.join(out))
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
