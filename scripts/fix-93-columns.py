#!/usr/bin/env python3
"""يصلّح صفوف الكود 93 سطر بسطر — كل سطر تاني بيتكتب زي ما هو بالبايت.

السبب: الملف فيه ٩ صفوف بعدد أعمدة مختلف (٣ بـ١٥ و٦ بـ١٨)، فأي إعادة توليد CSV
بتسطّحها. هنا السطر المستهدف بس هو اللي بيتعاد بناؤه، والباقي بيتنقل حرفيًا.

  chapter  <- اسم الباب (ف٣ / ف٨ / ملحق C)
  offset   <- الإزاحة المشتقة من evidence (آخر رقم في صيغة ص-…)
  note     <- اسم ملف الكروب محفوظ

بلا --apply: يطبع الـdiff فقط.
"""
import csv, io, re, sys

PATH = 'docs/page-offsets.csv'
CODE = '93'
TARGET_OFFSETS = {'ف٣', 'ف٨', 'ملحق C'}
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
PAIR = re.compile(r'PDF\s*(\d+)\s*=\s*ص\s*(?:[A-Za-z][\d\u0660-\u0669]*-|[\d\u0660-\u0669]+-)?([\d\u0660-\u0669]+)')


def derive(evidence):
    pairs = [(int(a), int(b.translate(AR))) for a, b in PAIR.findall(evidence or '')]
    if not pairs:
        return None
    offs = {a - b for a, b in pairs}
    return offs.pop() if len(offs) == 1 else None


def main(apply=False):
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        lines = f.read().split('\n')
    header = next(csv.reader([lines[0]]))
    ix = {name: i for i, name in enumerate(header)}

    out, changes = [], []
    for ln, line in enumerate(lines):
        if not line.strip():
            out.append(line)
            continue
        row = next(csv.reader([line]))
        if (row[ix['code']].strip() == CODE and row[ix['offset']].strip() in TARGET_OFFSETS):
            val = derive(row[ix['evidence']])
            old_chapter, old_offset = row[ix['chapter']], row[ix['offset']]
            row[ix['chapter']] = old_offset
            row[ix['offset']] = ('+%d' % val) if val is not None else ''
            note = row[ix['note']]
            row[ix['note']] = (note + ' | ' if note else '') + 'ملف الكروب: ' + old_chapter
            buf = io.StringIO()
            csv.writer(buf, lineterminator='').writerow(row)
            out.append(buf.getvalue())
            changes.append((ln + 1, old_chapter, old_offset, row[ix['chapter']], row[ix['offset']]))
        else:
            out.append(line)

    if len(changes) != 3:
        print('FAIL: expected 3 target rows, found %d' % len(changes))
        return 1
    print('lines changed: 3 ->', [c[0] for c in changes])
    for c in changes:
        print('  chapter: %-44s -> %s' % (c[1][:44], c[3]))
        print('  offset : %-44s -> %s' % (c[2][:44], c[4] or '<empty>'))

    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش.')
        return 0
    with open(PATH, 'w', encoding='utf-8', newline='') as f:
        f.write('\n'.join(out))
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
