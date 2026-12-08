#!/usr/bin/env python3
"""يمدّ ترويسة page-offsets.csv بعمودين: page, scheme (في الآخر بعد num_pos).

الـ٦ صفوف بتوع كود 59 مكتوبة أصلاً بـ١٨ عمود (قيم page/scheme موجودة في المكانين ١٧ و١٨).
باقي الصفوف تاخد خليتين فاضيتين في الآخر. مفيش قيمة موجودة بتتغيّر.

بلا --apply: يطبع الخطة. الإثبات: أول ١٦ عمود في كل صف لازم يفضلوا متطابقين.
"""
import csv, io, sys

PATH = 'docs/page-offsets.csv'
NEW = ['page', 'scheme']


def main(apply=False):
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        lines = f.read().split('\n')

    header = next(csv.reader([lines[0]]))
    if header[-1] != 'num_pos':
        print('FAIL: الترويسة مش بتخلص بـnum_pos — مش هلمس')
        return 1
    want_old = len(header)
    want_new = want_old + len(NEW)

    out, before16, changed, padded, kept18 = [], [], 0, 0, 0
    for ln, line in enumerate(lines):
        if not line.strip():
            out.append(line)
            continue
        if ln == 0:
            out.append(line.rstrip(',') + ',' + ','.join(NEW))
            continue
        row = next(csv.reader([line]))
        if len(row) == want_new:
            kept18 += 1
        elif len(row) == want_old:
            row = row + ['', '']
            padded += 1
        else:
            print(f'FAIL line {ln+1}: {len(row)} عمود — متوقع {want_old} أو {want_new}')
            return 1
        before16.append(tuple(row[:want_old]))
        buf = io.StringIO()
        csv.writer(buf, lineterminator='').writerow(row)
        newline = buf.getvalue()
        if newline != line:
            changed += 1
        out.append(newline)

    print(f'header: {want_old} -> {want_new} ({",".join(header)} -> +{",".join(NEW)})')
    print(f'rows: {len(before16)} · padded with empty page/scheme: {padded} · already 18 cols: {kept18} · lines rewritten: {changed}')

    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش.')
        return 0

    with open(PATH, 'w', encoding='utf-8', newline='') as f:
        f.write('\n'.join(out))

    # إثبات: أول ١٦ عمود زي ما هي + عدد الأعمدة بقى ١٨ في كل صف
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        after = [r for r in csv.reader(f.read().split('\n')) if r]
    after_hdr = after[0]
    same = all(tuple(r[:want_old]) == b for r, b in zip(after[1:], before16))
    widths = {len(r) for r in after[1:]}
    print(f'verify: header {len(after_hdr)} cols · row widths {sorted(widths)} · first-{want_old} unchanged: {same}')
    if not same or widths != {want_new}:
        print('FAIL: التحقق فشل')
        return 1
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
