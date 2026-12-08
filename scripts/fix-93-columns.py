#!/usr/bin/env python3
"""يصلّح صفوف الكود 93 (٣ صفوف) اللي `chapter` فيهم اسم ملف كروب و`offset` فيهم اسم باب.

التبديل الساذج بيحط اسم الملف في `offset` — وده غلط. الصح:
  chapter  <- اسم الباب (ف٣ / ف٨ / ملحق C)
  offset   <- الإزاحة المشتقة من `evidence` (PDF − المطبوع)
  note     <- اسم ملف الكروب محفوظ كما هو

بلا --apply: يطبع الـdiff فقط. بـ--apply: يكتب. أي صف تاني = فشل.
"""
import csv, re, sys, io

CODE = '93'
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
PAIR = re.compile(r'PDF\s*(\d+)\s*=\s*ص\s*(?:[A-Za-z]?[\d\u0660-\u0669]+-)?([\d\u0660-\u0669]+)')
PATH = 'docs/page-offsets.csv'


def derive(evidence):
    pairs = [(int(a), int(b.translate(AR))) for a, b in PAIR.findall(evidence or '')]
    if not pairs:
        return None
    offs = {a - b for a, b in pairs}
    return offs.pop() if len(offs) == 1 else None


def main(apply=False):
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        rd = csv.DictReader(f)
        fields = rd.fieldnames
        rows = list(rd)

    targets = [i for i, r in enumerate(rows)
               if (r.get('code') or '').strip() == CODE and (r.get('offset') or '').strip() in ('ف٣', 'ف٨', 'ملحق C')]
    if len(targets) != 3:
        print('FAIL: expected 3 target rows, found %d' % len(targets))
        return 1

    changes = []
    for i in targets:
        r = rows[i]
        old_chapter, old_offset = r['chapter'], r['offset']
        val = derive(r.get('evidence'))
        r['chapter'] = old_offset
        r['offset'] = ('+%d' % val) if val is not None else ''
        if val is None:
            r['note'] = ((r.get('note') or '') + ' | ' if r.get('note') else '') + 'غير مقيس — ' + old_offset
        r['note'] = ((r.get('note') or '') + ' | ' if r.get('note') else '') + 'ملف الكروب: ' + old_chapter
        changes.append((old_chapter, old_offset, r['chapter'], r['offset'], r.get('evidence', '')[:40]))

    print('rows changed: %d (targets %s)' % (len(changes), [i + 1 for i in targets]))
    for c in changes:
        print('  chapter: %-46s -> %s' % (c[0][:46], c[2]))
        print('  offset : %-46s -> %s   (evidence %s)' % (c[1][:46], c[3] or '<empty>', c[4]))

    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش. استخدم --apply للكتابة.')
        return 0

    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=fields, lineterminator='\n')
    w.writeheader()
    w.writerows(rows)
    with open(PATH, 'w', encoding='utf-8', newline='') as f:
        f.write(buf.getvalue())
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
