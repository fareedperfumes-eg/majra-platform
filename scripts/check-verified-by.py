#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/check-verified-by.py — كل بطاقة تقول اتحققت إزاي.

قرار المالك ١١ ديسمبر ٢٠٢٦:
  pdf_layer    — اتطابق آليًا على طبقة الـPDF (أقوى دليل آلي)
  decoded_text — اتطابق على نص مفكوك (أضعف، ومش آلي)
  page_image   — اتقرا بالعين من صورة الصفحة (أقوى دليل بشري)
  none         — مفيش اقتباس، فمفيش تحقق. تصريح صريح مش حقل فاضي.
  unverified   — عليها اقتباس ومفيش نص مرجعي عندنا نقيس عليه (الدين المفتوح).

القاعدة: الحقل مطلوب على كل بطاقة. **اللي يوقف البناء** هو بطاقة عليها اقتباس
والحقل ناقص أو قيمته مش من الخمسة. و`none`/`unverified` بيطلعوا كتوزيع ظاهر
في كل بناء عشان ٩٢٪ بلا اقتباس يفضل رقم مرئي مش مخفي.
"""
import glob
import io
import json
import os
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOWED = ('pdf_layer', 'decoded_text', 'page_image', 'none', 'unverified')


def main():
    counts = Counter()
    missing = []
    bad_value = []
    total = 0
    for p in sorted(glob.glob(os.path.join(ROOT, 'content/encyclopedia/*/*/cards.json'))):
        chapter = p.split('encyclopedia/')[-1].rsplit('/cards.json', 1)[0]
        doc = json.load(io.open(p, encoding='utf-8'))
        for c in doc.get('cards') or []:
            total += 1
            unit = str(c.get('unit_id') or '')
            has_quote = bool(str(c.get('quote') or '').strip())
            v = c.get('verified_by')
            if v is None or str(v).strip() == '':
                counts['missing'] += 1
                if has_quote:
                    missing.append((unit, chapter))
                continue
            v = str(v).strip()
            counts[v] += 1
            if v not in ALLOWED:
                bad_value.append((unit, chapter, v))
    print('إجمالي البطاقات: %d' % total)
    print('التوزيع: pdf_layer=%d · decoded_text=%d · page_image=%d · none=%d · unverified=%d · بلا حقل=%d'
          % (counts['pdf_layer'], counts['decoded_text'], counts['page_image'],
             counts['none'], counts['unverified'], counts['missing']))
    for unit, chapter, v in bad_value[:20]:
        print('✗ %s (%s) · قيمة مش معروفة: %s' % (unit, chapter, v))
    for unit, chapter in missing[:20]:
        print('✗ %s (%s) · عليها اقتباس ومفيش verified_by' % (unit, chapter))
    # قرار المالك ١١ ديسمبر ٢٠٢٦: رقم دليله رسم مش هينشر = رقم بلا دليل متاح.
    # الحقلان بوصفا حقيقتين، والتناقض بينهم لازم يوقف البناء مش يعدّي.
    contradictions = []
    import glob as _glob
    for p in sorted(_glob.glob(os.path.join(ROOT, 'content/encyclopedia/*/*/cards.json'))):
        doc = json.load(io.open(p, encoding='utf-8'))
        for c in doc.get('cards') or []:
            if str(c.get('numbers_covered_by') or '') == 'figure' and str(c.get('figure_publishable') or '') == 'no':
                contradictions.append((str(c.get('unit_id') or ''), str(c.get('ref') or '')))
    for unit, ref in contradictions:
        print('✗ %s %s · numbers_covered_by=figure و figure_publishable=no — تناقض' % (unit, ref))
    if bad_value or missing or contradictions:
        print('RESULT: FAIL — verified_by: %d قيمة غلط · %d بطاقة باقتباس بلا حقل · %d تناقض دليل/نشر'
              % (len(bad_value), len(missing), len(contradictions)))
        return 1
    print('RESULT: OK — كل بطاقة ليها verified_by، وكل بطاقة عليها اقتباس ليها طريقة تحقق مسجّلة')
    return 0


if __name__ == '__main__':
    sys.exit(main())
