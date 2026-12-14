#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/toc-from-offsets.py — خرايط أبواب من docs/page-offsets.csv.

الحد اللي لازم يتقال: **الجدول ده جدول إزاحات، مش فهرس.** ٢١٥ كود من ٢٧٣ عندهم
صف واحد للوثيقة كلها — يعني مفيش فيهم أي بنية أبواب. اللي بيتولّد هنا هو
**مستوى باب**، ومكتوب في أول كل ملف إنه كده، وإن `source: page-offsets`.

بيتولّد بس للأكواد اللي تسميات أبوابها مفاتيح صافية (`3` · `36.2` · `A`).
الأكواد اللي تسميتها نص حر (زي «Ch IV «Exposed Linings» → PDF 98») بتتسجّل
في التقرير كـ«محتاجة استخراج من الملف» ومش بيتولّد لها ملف بلا داعي.
"""
import csv, io, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV = os.path.join(ROOT, 'docs/page-offsets.csv')
KEY = re.compile(r'^[0-9]{1,2}(\.[0-9]{1,2})?$|^[A-Z]{1,2}[0-9]{0,2}$')
ORD = {'الأول':'1','الاول':'1','الثاني':'2','الثالث':'3','الرابع':'4','الخامس':'5',
       'السادس':'6','السابع':'7','الثامن':'8','التاسع':'9','العاشر':'10'}
PREFIX = re.compile(r'^\s*(الباب|الفصل|الملحق|الجزء|باب|فصل|ملحق|جزء|Ch|Chapter|Appendix|Part)\s+')
def normalize(l):
    t = PREFIX.sub('', l.strip())
    t = ORD.get(t.strip(), t).strip()
    return t
SKIP = {'', '-', 'الوثيقة', 'القاموس'}

def read_rows():
    with io.open(CSV, encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

def main(write=True):
    rows = read_rows()
    by = collections.defaultdict(list)
    for r in rows:
        by[(r.get('code') or '').strip()].append(r)
    made, prose, single = [], [], []
    for code in sorted(by, key=lambda c: (len(c), c)):
        rs = by[code]
        labels = []
        for r in rs:
            l = (r.get('chapter') or '').strip()
            if l in SKIP or l in labels:
                continue
            labels.append(l)
        if len(labels) < 2:
            single.append(code)
            continue
        labels = [normalize(l) for l in labels]
        if not all(KEY.match(l) for l in labels):
            prose.append((code, labels))
            continue
        body = [r for r in rs if (r.get('chapter') or '').strip() in SKIP]
        body_scheme = (body[0].get('scheme') or '').strip() if body else ''
        if body_scheme in ('single_page', 'book_page'):
            prose.append((code, ['ترقيم متصل — محتاج فهرس من الملف نفسه']))
            continue
        schemes = {(r.get('scheme') or '').strip() for r in rs}
        scheme = 'chapter_page' if 'chapter_page' in schemes else (
            'composite' if 'composite' in schemes else (
            'appendix_page' if 'appendix_page' in schemes else 'section_page'))
        doc = (rs[0].get('doc') or '').strip()
        sha = (rs[0].get('file_sha256') or '').strip()
        order = sorted(labels, key=lambda l: (0, int(l)) if l.isdigit() else (1, l))
        out = [f'# فهرس الوثيقة {code} — {doc}', '',
               '**المستوى: باب. مش قسم.** الخريطة دي **مبنية من `docs/page-offsets.csv`**، '
               'والجدول ده جدول إزاحات — الأسماء مش فيه، والصفحات جوّه الباب بترقيم الباب نفسه.',
               '', f'**`source: page-offsets`** · **نظام الترقيم:** `{scheme}`'
               + (f' · **بصمة الملف:** `{sha[:16]}…`' if sha else ''), '',
               '| الوحدة | الاسم | أول صفحة مطبوعة |', '|---|---|---|']
        for l in order:
            out.append(f'| {l} | — | 1 |')
        out += ['', '**آخر صفحة مطبوعة:** — (الترقيم جوّه كل باب، فمفيش آخر صفحة على مستوى الوثيقة)',
                '', '**الاستعمال:** بطاقة بتستشهد بـ`ص C-P` بتخص الوحدة `C`. '
                'الوحدة اللي مالهاش ولا بطاقة = **ناقصة بالاسم**، لحد ما مصدرها يتقرا.']
        p = os.path.join(ROOT, 'docs', f'doc-{code}-toc.md')
        if write and not os.path.exists(p):
            io.open(p, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
        made.append((code, len(order), scheme, doc[:40]))
    print(f'ملفات مولَّدة: {len(made)}')
    for m in made[:60]: print('  ', m)
    print(f'\nأكواد تسميتها نص حر (محتاجة استخراج من الملف): {len(prose)}')
    for c, l in prose: print('  ', c, l[:4])
    print(f'\nأكواد بصف واحد (مفيش بنية أبواب في الجدول): {len(single)}')

if __name__ == '__main__':
    main(write='--dry' not in sys.argv)
