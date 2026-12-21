#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/check-quote-coverage.py — بوابة تغطية الاقتباس (بند مستقل).

قرار المالك ١٤ ديسمبر ٢٠٢٦: `check-body-numbers` بتقيس **تغيّر المتن**، وإحنا بنصلّح
**الاقتباسات** — فالبوابة كانت بترجع OK على شغل مش شايفاه. دي بوابة تانية لحاجة تانية:
كل رقم في المتن لازم يبان في الاقتباس اللي القارئ بيشوفه.

التطبيع قبل المطابقة (قاعدة واحدة): أرقام عربية-هندية · كسور · كلمات عدد · سنين · أسس ·
إحالات الأشكال والجداول. الاستثناءات: authored_basis · derivation · numbers_covered_by=figure ·
needs_eye · source_error. البطاقات اللي مالهاش اقتباس خالص مش بند التغطية (بند تاني).
"""
import importlib.util
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('cbn', os.path.join(HERE, 'check-body-numbers.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

# السقف باتجاه واحد: ينقص، وممنوع يزيد. الرقم مقيس بالبوابة نفسها.
QUOTE_COVERAGE_MAX = 228  # مقيس: V13.3.002 + V13.3.004 اتقفلوا باقتباس جدول ص٤٧ (230 -> 228)


def main():
    # رقم بلا sha مش قابل للمقارنة: البوابة بتقيس كوميت، فلازم تقول أين قاست.
    sha = m.git(['rev-parse', '--short=10', 'HEAD']).strip()
    branch = m.git(['rev-parse', '--abbrev-ref', 'HEAD']).strip()
    dirty = subprocess.run(['git', 'status', '--porcelain'], cwd=m.ROOT, capture_output=True, text=True).stdout.strip()
    print('measured_at: %s  head_of: %s' % (sha, branch))
    if dirty:
        print('DIRTY_TREE — numbers may be stale (%d ملف متغير غير كومتت)' % len(dirty.splitlines()))
    head = m.cards_at('HEAD')
    gap = []
    # ── محاسبة المقيس وغير المقيس (قاعدة ١٠: بوابة تقول PASS على نطاق أقل من نطاقها = PASS كاذب) ──
    unm = {'بلا حقل اقتباس': 0, 'اقتباس بلا كود وثيقة': 0, 'استثناء معلن': 0, 'متن بلا أرقام': 0}
    measured = 0
    for key, c in head.items():
        body = c.get('body') or ''
        if not body:
            unm['متن بلا أرقام'] += 1
            continue
        nums = m.numbers_in(m.norm(body))
        if not nums:
            unm['متن بلا أرقام'] += 1
            continue
        if str(c.get('authored_basis') or '').strip() or str(c.get('derivation') or '').strip():
            unm['استثناء معلن'] += 1
            continue
        if str(c.get('numbers_covered_by') or '') == 'figure' or c.get('needs_eye') is True or c.get('source_error'):
            unm['استثناء معلن'] += 1
            continue
        q = m.norm(c.get('quote'))
        if not q.strip():
            unm['بلا حقل اقتباس'] += 1
            continue
        if not str(c.get('source_ref') or c.get('ref') or '').strip():
            unm['اقتباس بلا كود وثيقة'] += 1
            continue
        measured += 1
        un = sorted(n for n in nums if n not in q)
        if un:
            gap.append((key, un))
    total = len(head)
    subject = measured + unm['بلا حقل اقتباس'] + unm['اقتباس بلا كود وثيقة'] + unm['استثناء معلن']
    pct = (100.0 * measured / subject) if subject else 0.0
    with_quote = sum(1 for c in head.values() if str(c.get('quote') or '').strip())
    print('cards: %d' % total)
    print('نطاق البوابة (بطاقات فيها أرقام): %d · مقيس منها %d (%.1f%%) · غير مقيس %d'
          % (subject, measured, pct, subject - measured))
    for k, v in unm.items():
        print('  · %s: %d' % (k, v))
    print('رقم الإقفال (كل البطاقات): %d/%d فيها حقل اقتباس (%.1f%%) · %d بلا اقتباس'
          % (with_quote, total, 100.0 * with_quote / total, total - with_quote))
    print('فجوة تغطية: %d (السقف %d)' % (len(gap), QUOTE_COVERAGE_MAX))
    for key, un in gap[:40]:
        print('✗ %s · أرقام في المتن بلا تغطية: %s' % (key, ' · '.join(un)))
    if len(gap) > 40:
        print('... و%d بطاقة تانية' % (len(gap) - 40))
    if len(gap) > QUOTE_COVERAGE_MAX:
        print('RESULT: FAIL — فجوات التغطية زادت: %d فوق السقف %d' % (len(gap), QUOTE_COVERAGE_MAX))
        return 1
    # بوابة على أقل من نص نطاقها مش بوابة: NOT_MEASURED، وممنوع يتلوّن أخضر.
    if subject and measured * 2 < subject:
        print('RESULT: NOT_MEASURED — %d/%d من نطاق البوابة مقيسة (%.1f%%) · الفجوة داخل السقف لكن النطاق مش مغطى. ممنوع يتلوّن أخضر.'
              % (measured, subject, pct))
        return 2
    print('RESULT: OK — فجوات التغطية %d، مش فوق السقف %d · النطاق المقيس %d/%d (%.1f%%)'
          % (len(gap), QUOTE_COVERAGE_MAX, measured, total, pct))
    return 0


if __name__ == '__main__':
    sys.exit(main())
