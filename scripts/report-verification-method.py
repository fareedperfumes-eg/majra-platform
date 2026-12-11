#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""توزيع طريقة التحقق لكل بطاقة — قراءة فقط، بلا تعديل على البطاقات.

قرار المالك ١١ ديسمبر ٢٠٢٦: كل بطاقة لازم تعرف «اتحققت إزاي»:
pdf_layer (طبقة PDF) · decoded_text (نص مفكوك) · page_image (عين على الصورة).
الأداة دي بتقيس التوزيع الحالي من الشجرة وتكتبه في docs/quote-verification-method.csv
عشان الرقم يبقى مرئي قبل أي قرار على حقل verified_by.
"""
import csv
import glob
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, 'docs/reference-text.csv')


def ref_codes():
    out = {}
    if not os.path.exists(REF):
        return out
    with io.open(REF, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            code = str(r.get('code') or '').strip()
            if code:
                out[code.lstrip('0') or '0'] = str(r.get('kind') or '').strip()
    return out


def main():
    refs = ref_codes()
    rows = []
    counts = {'page_image': 0, 'decoded_text': 0, 'pdf_layer': 0, 'no_quote': 0, 'unmeasurable': 0}
    for p in sorted(glob.glob(os.path.join(ROOT, 'content/encyclopedia/*/*/cards.json'))):
        chapter = p.split('encyclopedia/')[-1].rsplit('/cards.json', 1)[0]
        doc = json.load(io.open(p, encoding='utf-8'))
        for c in doc.get('cards') or []:
            unit = str(c.get('unit_id') or '')
            q = str(c.get('quote') or '').strip()
            ref = str(c.get('source_ref') or '')
            code = ''
            import re
            m = re.search(r'كود\s*0*(\d+)', ref)
            if m:
                code = m.group(1)
            if not q:
                method = 'no_quote'
            elif c.get('quote_verified_visual') or str(c.get('visual_verified') or '').strip():
                method = 'page_image'
            elif code and (code.lstrip('0') or '0') in refs:
                kind = refs[code.lstrip('0') or '0']
                method = 'decoded_text' if kind in ('decoded_layer', 'reconstructed') else 'pdf_layer'
            else:
                method = 'unmeasurable'
            counts[method] += 1
            rows.append([unit, c.get('ref') or '', code, method, chapter])
    out = os.path.join(ROOT, 'docs/quote-verification-method.csv')
    with io.open(out, 'w', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['unit_id', 'card_id', 'code', 'verified_by', 'chapter'])
        w.writerows(rows)
    total = sum(counts.values())
    print('إجمالي البطاقات: %d' % total)
    for k in ('pdf_layer', 'decoded_text', 'page_image', 'unmeasurable', 'no_quote'):
        print('  %-12s %d' % (k, counts[k]))
    print('RESULT: التوزيع مكتوب في docs/quote-verification-method.csv')


if __name__ == '__main__':
    main()
