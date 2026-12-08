#!/usr/bin/env python3
"""يضيف page_from / page_to / range_source لملف page-offsets.csv.

المدى لم يُخمَّن: عدد الصفحات مقروء من عمود `pages` في library-code-title-map.csv.
  كود بملف واحد  -> page_from=1, page_to=pages, range_source=library_pages
  كود بملفات متعددة -> page_from/page_to = NULL, range_source=multi_file_unknown  (قرار مسجّل، مش حقل فاضي)
  كود بلا ملف أو بلا صفحات -> NULL, range_source=NULL

إضافة أعمدة في الآخر فقط. بلا --apply: يطبع الخطة.
"""
import csv, collections, sys

PATH = 'docs/page-offsets.csv'
LIB = '/downloads/library-code-title-map.csv'
NEW = ['page_from', 'page_to', 'range_source']


def main(apply=False):
    with open(PATH, encoding='utf-8-sig', newline='') as f:
        lines = f.read().split('\n')
    header = next(csv.reader([lines[0]]))
    rows = [next(csv.reader([l])) for l in lines[1:] if l.strip()]
    ix = {n: i for i, n in enumerate(header)}
    if any(c in header for c in NEW):
        print('FAIL: الأعمدة موجودة أصلاً — مش هعيد الكتابة')
        return 1

    pages = {}
    for r in csv.DictReader(open(LIB, encoding='utf-8-sig')):
        c = (r.get('code') or '').strip().lstrip('0') or '0'
        try:
            pages[c] = int((r.get('pages') or '').strip())
        except ValueError:
            pass

    # كود بأكتر من صف على نفس الملف = الملف بيغطي أكتر من فصل، فالمدى الكامل مش صح لأي صف.
    percode = collections.Counter(r[ix['code']].strip() for r in rows if r[ix['file']].strip())
    files = collections.defaultdict(set)
    for r in rows:
        f = r[ix['file']].strip()
        if f:
            files[r[ix['code']].strip()].add(f)

    stat = collections.Counter()
    tails = []
    for r in rows:
        code = r[ix['code']].strip()
        fl = files.get(code, set())
        if not fl:
            tails.append(('', '', ''))
            stat['no_file'] += 1
        elif len(fl) > 1 or percode[code] > 1:
            tails.append(('', '', 'multi_file_unknown'))
            stat['multi_file_unknown'] += 1
        elif code in pages:
            tails.append(('1', str(pages[code]), 'library_pages'))
            stat['library_pages'] += 1
        else:
            tails.append(('', '', ''))
            stat['no_pages'] += 1

    print('rows:', len(rows))
    for k in ('library_pages', 'multi_file_unknown', 'no_file', 'no_pages'):
        print(f'  {k}: {stat[k]}')
    print(f'  columns: {len(header)} -> {len(header) + len(NEW)} (+{",".join(NEW)})')

    if not apply:
        print('\n--dry-run: الملف ما اتغيّرش.')
        return 0

    out = [lines[0].rstrip(',') + ',' + ','.join(NEW)]
    it = iter(tails)
    for line in lines[1:]:
        if not line.strip():
            out.append(line)
            continue
        a, b, c = next(it)
        out.append(line + ',' + ','.join((a, b, c)))
    with open(PATH, 'w', encoding='utf-8', newline='') as f:
        f.write('\n'.join(out))
    print('written:', PATH)
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
