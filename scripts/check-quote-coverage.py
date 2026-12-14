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
    for key, c in head.items():
        body = c.get('body') or ''
        if not body:
            continue
        nums = m.numbers_in(m.norm(body))
        if not nums:
            continue
        if str(c.get('authored_basis') or '').strip() or str(c.get('derivation') or '').strip():
            continue
        if str(c.get('numbers_covered_by') or '') == 'figure' or c.get('needs_eye') is True or c.get('source_error'):
            continue
        q = m.norm(c.get('quote'))
        if not q.strip():
            continue
        un = sorted(n for n in nums if n not in q)
        if un:
            gap.append((key, un))
    print('cards: %d' % len(head))
    print('فجوة تغطية: %d (السقف %d)' % (len(gap), QUOTE_COVERAGE_MAX))
    for key, un in gap[:40]:
        print('✗ %s · أرقام في المتن بلا تغطية: %s' % (key, ' · '.join(un)))
    if len(gap) > 40:
        print('... و%d بطاقة تانية' % (len(gap) - 40))
    if len(gap) > QUOTE_COVERAGE_MAX:
        print('RESULT: FAIL — فجوات التغطية زادت: %d فوق السقف %d' % (len(gap), QUOTE_COVERAGE_MAX))
        return 1
    print('RESULT: OK — فجوات التغطية %d، مش فوق السقف %d' % (len(gap), QUOTE_COVERAGE_MAX))
    return 0


if __name__ == '__main__':
    sys.exit(main())
