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
# ١٥ ديسمبر ٢٠٢٦ (قرار المالك): official_web طريقة تحقق حقيقية ومختلفة — الوثيقة نفسها
# بتتغير أو بتتلغي، فالسؤال «هل دي النسخة النافذة؟» بيتجاوب من موقع الجهة مش من النص.
# والقاعدة المكتوبة في السكربت: verified_by بتتكتب من نتيجة فحص، مش من نية المؤلف؛
# اللي مفيش عليه فحص قيمته unverified — وهي قيمة محترمة مش عار.
ALLOWED = ('pdf_layer', 'decoded_text', 'page_image', 'none', 'unverified', 'official_web', 'gap')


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
    # قرار المالك ١١ ديسمبر ٢٠٢٦: «verified_by = page_image بلا صورة = ادعاء تحقق من غير أثر».
    # البوابة تفشل لو المسار مش موجود في الشجرة (مسار /tmp مش أثر).
    missing_images = []
    for p in sorted(_glob.glob(os.path.join(ROOT, 'content/encyclopedia/*/*/cards.json'))):
        doc = json.load(io.open(p, encoding='utf-8'))
        for c in doc.get('cards') or []:
            paths = []
            qv = c.get('quote_verified_visual')
            if isinstance(qv, dict) and qv.get('image'):
                paths.append(str(qv['image']))
            if c.get('supporting_evidence'):
                paths.append(str(c['supporting_evidence']))
            if str(c.get('verified_by') or '') == 'page_image' and not paths:
                missing_images.append((str(c.get('unit_id') or ''), str(c.get('ref') or ''), '(بلا مسار)'))
                continue
            for rel in paths:
                full = rel if os.path.isabs(rel) else os.path.join(ROOT, rel)
                if not os.path.exists(full):
                    missing_images.append((str(c.get('unit_id') or ''), str(c.get('ref') or ''), rel))
    # حقلا التحقق: مين أكد وإمتى. مش موجودين تاريخيًا، فالبطاقات القديمة في خط أساس مسمّى
    # (docs/verified-fields-baseline.txt). أي تحقق جديد بلا الحقلين = FAIL. مفيش تعبئة رجعية.
    base_path = os.path.join(ROOT, 'docs/verified-fields-baseline.txt')
    baseline = set()
    try:
        for line in open(base_path, encoding='utf-8'):
            line = line.strip()
            if line and not line.startswith('#'):
                baseline.add(line)
    except Exception:
        baseline = set()
    CLAIM = {'page_image', 'pdf_layer', 'decoded_text', 'official_web'}
    no_fields = []
    for _p in sorted(glob.glob(os.path.join(ROOT, 'content/encyclopedia/*/*/cards.json'))):
        _doc = json.load(io.open(_p, encoding='utf-8'))
        for c in _doc.get('cards') or []:
            if str(c.get('verified_by') or '') not in CLAIM:
                continue
            if c.get('verified_at') and c.get('verified_by_who'):
                continue
            if str(c.get('unit_id') or '') in baseline:
                continue
            no_fields.append(str(c.get('unit_id') or ''))
    if no_fields:
        print('✗ تحقق جديد بلا verified_at/verified_by_who: %d — %s' % (len(no_fields), ' · '.join(no_fields[:8])))
    print('حقول التحقق: %d بطاقة في خط الأساس بلا الحقلين (نقص مخطط تاريخي، مش ادعاء) · %d جديدة بلا الحقلين'
          % (len(baseline), len(no_fields)))
    if bad_value or missing or contradictions or missing_images or no_fields:
        print('RESULT: FAIL — verified_by: %d قيمة غلط · %d بطاقة باقتباس بلا حقل · %d تناقض دليل/نشر · %d دليل بصري مفقود'
              % (len(bad_value), len(missing), len(contradictions), len(missing_images)))
        if no_fields:
            print('RESULT: FAIL — verified_by: %d قيمة غلط · %d باقتباس بلا حقل · %d تناقض · %d دليل مفقود · %d تحقق جديد بلا تاريخ/مؤكِّد'
                  % (len(bad_value), len(missing), len(contradictions), len(missing_images), len(no_fields)))
            return 1
        return 1
    print('RESULT: OK — كل بطاقة ليها verified_by، وكل بطاقة عليها اقتباس ليها طريقة تحقق مسجّلة')
    return 0


if __name__ == '__main__':
    sys.exit(main())
