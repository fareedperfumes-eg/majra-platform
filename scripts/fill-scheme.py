#!/usr/bin/env python3
"""يكتب عمود scheme من evidence — الشكل مش دليل، الدليل هو اللي في الصف.

  evidence فيه ص<a>-<b>        -> section_page
  evidence فيه App/A-<n>/ملحق  -> appendix_page
  evidence فيه ص<n> لوحده      -> book_page
  مفيش دليل                    -> unclear   (بالاسم، مش سايب فاضي)

بلا --apply: يطبع التوزيع قبل/بعد.
"""
import csv, io, re, sys, collections

PATH = 'docs/page-offsets.csv'
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
SEC = re.compile(r'ص\s*[A-Za-z]?\d+\s*-\s*\d+|[IVX]{1,4}-\d+-\d+|\d+\.\d+|(?<![\d–-])\d+-\d+(?![\d–-])')
APP = re.compile(r'\bApp\b|ملحق\s*[A-Z]|(?:^|[^A-Za-z])[A-Z]-\d+')
BOOK = re.compile(r'ص\s*\d+|PDF\s*\d+\s*=\s*\d+')


def scheme_of(evidence):
    e = (evidence or '').translate(AR)
    if SEC.search(e):
        return 'section_page'
    if APP.search(e):
        return 'appendix_page'
    if BOOK.search(e):
        return 'book_page'
    return 'unclear'


def main(apply=False):
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        lines = f.read().split('\n')
    header = next(csv.reader([lines[0]]))
    ix = {n: i for i, n in enumerate(header)}
    if 'scheme' not in ix:
        print('FAIL: مفيش عمود scheme')
        return 1

    before, after = collections.Counter(), collections.Counter()
    out = [lines[0]]
    changed = 0
    for line in lines[1:]:
        if not line.strip():
            out.append(line)
            continue
        row = next(csv.reader([line]))
        before[(row[ix['scheme']] or '').strip() or '<empty>'] += 1
        s = scheme_of(row[ix['evidence']])
        after[s] += 1
        if (row[ix['scheme']] or '').strip() != s:
            changed += 1
        row[ix['scheme']] = s
        buf = io.StringIO()
        csv.writer(buf, lineterminator='').writerow(row)
        out.append(buf.getvalue())

    print('scheme before:', dict(before))
    print('scheme after :', dict(after))
    print('rows changed :', changed)

    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش.')
        return 0
    with open(PATH, 'w', encoding='utf-8', newline='') as f:
        f.write('\n'.join(out))
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
