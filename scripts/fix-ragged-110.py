#!/usr/bin/env python3
"""يرحّل صفوف الكود 110 الناقصة عمود (٣ صفوف، ١٥ عمود بدل ١٦).

الصف المكسور بيبدأ من `evidence` مكان `offset`. القيمة المستعادة متحققة بطريقتين:
  (أ) حساب من evidence:  PDF 41 = ص4-13  -> 41-13 = +28
  (ب) الرقم المكتوب في أول نص evidence:  **+28**
والتلاتة مطابقين في الطريقة (أ) و(ب).

بلا --apply: يطبع الـdiff فقط. سطر واحد بس لكل صف، والباقي بيتنقل حرفيًا.
"""
import csv, io, re, sys

PATH = 'docs/page-offsets.csv'
CODE = '110'
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
PAIR = re.compile(r'PDF\s*(\d+)\s*=\s*ص\s*(?:[A-Za-z][\d\u0660-\u0669]*-|[\d\u0660-\u0669]+-)?([\d\u0660-\u0669]+)')
STATED = re.compile(r'^\*{0,2}([+-]\d+)\*{0,2}')


def main(apply=False):
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        lines = f.read().split('\n')
    want = len(next(csv.reader([lines[0]])))
    out, changes = [], []
    for ln, line in enumerate(lines):
        if not line.strip():
            out.append(line)
            continue
        row = next(csv.reader([line]))
        if row and row[0].strip() == CODE and len(row) == want - 1:
            evidence = row[3]
            pairs = [(int(a), int(b.translate(AR))) for a, b in PAIR.findall(evidence)]
            offs = {a - b for a, b in pairs}
            stated = STATED.match(evidence.strip())
            calc = offs.pop() if len(offs) == 1 else None
            said = int(stated.group(1)) if stated else None
            if calc is None or said is None or calc != said:
                print(f'FAIL line {ln+1}: calc={calc} stated={said} — مش هكتب تخمين')
                return 1
            row = row[:3] + ['+%d' % calc] + row[3:]
            buf = io.StringIO()
            csv.writer(buf, lineterminator='').writerow(row)
            out.append(buf.getvalue())
            changes.append((ln + 1, evidence[:40], '+%d' % calc))
        else:
            out.append(line)

    if len(changes) != 3:
        print('FAIL: expected 3 rows, found %d' % len(changes))
        return 1
    print('rows to fix: 3')
    for c in changes:
        print(f'  line {c[0]}: offset <- {c[2]}   (evidence: {c[1]})')
    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش.')
        return 0
    with open(PATH, 'w', encoding='utf-8', newline='') as f:
        f.write('\n'.join(out))
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
