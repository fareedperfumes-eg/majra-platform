#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""تعداد أشكال أرقام الصفحات في الموسوعة.

بيقرا content/encyclopedia/v*/ch*/cards.json و apx*، بيستثني البطاقات المخفية والمندمجة
(يعني بيعدّ المنشور)، وبيصنّف رمز الصفحة اللي بعد «· ص» على أشكال مغلقة.
الاستخدام: python3 scripts/page-format-census.py
"""
import collections
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')

SHAPES = [
    (r'\d+', 'رقم مجرد (ص 29)'),
    (r'\d+[-–]\d+', 'رقم-رقم (ص 3-1)'),
    (r'\d+[-–]\d+\.\d+', 'رقم-رقم.رقم (ص 630-4.25)'),
    (r'\d+(\.\d+)+-\d+', 'قسم.قسم-صفحة (ص 7.1-1)'),
    (r'\d+[A-Za-z]?[-–]\d+', 'رقم+حرف-رقم (ص 15A-1)'),
    (r'\d+[\u0621-\u064A]?[-–]\d+', 'رقم+حرف عربي-رقم (ص 16أ-2)'),
    (r'[IVXLC]+\.\d+-\d+', 'روماني.رقم-صفحة (ص II.5-36)'),
    (r'[IVXLC]+-\d+-\d+', 'روماني-رقم-رقم (ص II-2-1)'),
    (r'[A-Za-z]+\d*[-–]\d+', 'حرف-صفحة (ص B-1 · F-5)'),
    (r'\d+(\.\d+)+', 'قسم.قسم بلا صفحة (ص 3.2)'),
    (r'[A-Za-z]+', 'كلمة لاتينية (ص xxiii)'),
    (r'[^\s]+،', 'أول صفحة في قايمة صفحات (ص 29، 30)'),
]

NO_PAGE = [
    ('مؤلَّف', r'^مؤلَّ?ف'),
    ('مش ادعاء', r'^مش ادعاء'),
    ('فجوة معلنة', r'^فجوة'),
    ('قياس داخلي', r'^قياس داخلي|^فحص كود'),
    ('مفهوم', r'^مفهوم'),
    ('إرشاد', r'^إرشاد'),
    ('كود · فصل/قسم/Section (بلا صفحة)', r'^كود\s*\d+\s*·\s*(?:الفصل|القسم|Section)'),
    ('كود · ورقة', r'^كود\s*\d+\s*·\s*ورقة'),
    ('كود بلا ص ولا فصل', r'^كود\s*\d+'),
    ('إحالة داخلية', r'^إحالة داخلية|^المجلد'),
    ('فاضي', r'^$'),
]


def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'content/encyclopedia/v*/ch*/cards.json'))) + \
            sorted(glob.glob(os.path.join(ROOT, 'content/encyclopedia/v*/apx*/cards.json')))
    cards = []
    for f in files:
        for c in json.load(open(f, encoding='utf-8')).get('cards') or []:
            if c.get('hidden') is True or c.get('merged_into'):
                continue
            cards.append(c)

    shapes = collections.Counter()
    no_page = collections.Counter()
    with_page = 0
    unknown = collections.Counter()
    for c in cards:
        ref = str(c.get('source_ref') or '').strip()
        m = re.search(r'·\s*ص(?:فحة)?\s*([^\s·,)]+)', ref.translate(AR))
        if m:
            with_page += 1
            tok = m.group(1).translate(AR)
            for pat, label in SHAPES:
                if re.fullmatch(pat, tok):
                    shapes[label] += 1
                    break
            else:
                unknown[tok[:20]] += 1
        else:
            for label, pat in NO_PAGE:
                if re.match(pat, ref):
                    no_page[label] += 1
                    break
            else:
                no_page['وسوم أخرى'] += 1

    print('بطاقات منشورة: %d · فيها رقم صفحة: %d · بلا رقم صفحة: %d' % (len(cards), with_page, len(cards) - with_page))
    print('\nأشكال أرقام الصفحات:')
    for _pat, label in SHAPES:
        if shapes[label]:
            print('%6d  %s' % (shapes[label], label))
    if unknown:
        print('%6d  أشكال مش في القايمة: %s' % (sum(unknown.values()), dict(unknown.most_common(5))))
    print('\nبلا رقم صفحة:')
    for label, _pat in NO_PAGE:
        if no_page[label]:
            print('%6d  %s' % (no_page[label], label))
    if no_page['وسوم أخرى']:
        print('%6d  وسوم أخرى' % no_page['وسوم أخرى'])
    print('\nمجموع بلا رقم صفحة: %d' % sum(no_page.values()))

    # قوايم الصفحات: قرار المالك ١٤ ديسمبر ٢٠٢٦ — الشكل معتمد بشرطين: ٣ صفحات كتير،
    # والمدى بين أول صفحة وآخرها ≤ ٥ صفحات مطبوعة. الفلتر ده إبلاغ مش حكم.
    lists = []
    for c in cards:
        ref = str(c.get('source_ref') or '').strip()
        if not re.search(r'·\s*ص(?:فحة)?\s*[^\s·,)]+،', ref.translate(AR)):
            continue
        tail = ref.translate(AR).split('· ص', 1)[-1].split('·')[0]
        pages = [p.strip() for p in re.split(r'[،,]', tail) if p.strip()]
        # كل صفحة بتتحوّل لـ(نظام, مفتاح القسم, رقم الصفحة):
        #   «29» → رقم مجرد · «8-5» أو «6.14» → قسم-صفحة (المفتاح 8 أو 6).
        keys = []
        for p in pages:
            mm = re.fullmatch(r'(\d+)', p)
            if mm:
                keys.append(('plain', None, int(mm.group(1))))
                continue
            mm = re.fullmatch(r'(\d+)[-–](\d+)', p)
            if mm:
                keys.append(('section', mm.group(1), int(mm.group(2))))
                continue
            mm = re.fullmatch(r'(\d+)\.(\d+)', p)
            if mm:
                keys.append(('section', mm.group(1), int(mm.group(2))))
                continue
            keys.append(('unknown', None, None))
        # المدى يتحسب جوه نفس نظام الترقيم ونفس القسم بس (قرار المالك ١٤ ديسمبر ٢٠٢٦):
        # «1–7 · 2–1» قسمين مختلفين، فمقارنتهم بتطلع مدى وهمي.
        systems = {(k[0], k[1]) for k in keys}
        comparable = len(systems) == 1 and 'unknown' not in {k[0] for k in keys}
        nums = [k[2] for k in keys if k[2] is not None]
        span = (max(nums) - min(nums)) if comparable and len(nums) >= 2 else None
        lists.append((c.get('unit_id'), len(pages), span, ref))
    print('\nقوايم صفحات: %d' % len(lists))
    print('  أكتر من ٣ صفحات: %d' % sum(1 for _u, n, _s, _r in lists if n > 3))
    print('  مدى أكتر من ٥ صفحات: %d' % sum(1 for _u, _n, s, _r in lists if s is not None and s > 5))
    print('  مقارنة مش ممكنة (أنظمة ترقيم مختلفة): %d' % sum(1 for _u, _n, s, _r in lists if s is None))
    for u, n, s, r in lists:
        if n > 3 or (s is not None and s > 5) or s is None:
            print('    %s · %d صفحات · %s · %s' % (u, n, ('مدى %d' % s) if s is not None else 'مقارنة مش ممكنة', r[:60]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
