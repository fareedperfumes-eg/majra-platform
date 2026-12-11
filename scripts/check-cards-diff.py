#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/check-cards-diff.py — إثبات إن إعادة كتابة ملفات البطاقات مغيّرتش محتوى.

قرار المالك ١١ ديسمبر ٢٠٢٦: «فرق ٤٢ ألف سطر هو المكان اللي محتوى بيضيع فيه
ومحدش بيلاحظ». الأداة بتفك الـJSON على الكوميتين وتقارن بطاقة ببطاقة
وحقل بحقل، وبتقول:
  - كام بطاقة اتغيّرت فعلًا
  - كام بطاقة اتغيّر فيها حقل غير المسموح (لازم صفر)
  - كام بطاقة اتشالت / اتضافت (لازم صفر)

الاستخدام: python3 scripts/check-cards-diff.py [BASE] [HEAD] [--allow field1,field2]
"""
import glob
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git(args):
    return subprocess.run(['git'] + args, cwd=ROOT, capture_output=True, text=True).stdout


def cards_at(rev):
    out = {}
    files = git(['ls-tree', '-r', '--name-only', rev, '--', 'content/encyclopedia']).splitlines()
    for f in files:
        if not f.endswith('/cards.json'):
            continue
        raw = git(['show', '%s:%s' % (rev, f)])
        try:
            doc = json.loads(raw)
        except Exception:
            continue
        for i, c in enumerate(doc.get('cards') or []):
            key = str(c.get('unit_id') or '') or ('%s#%d' % (f, i))
            out[key] = c
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    allow = set()
    for a in sys.argv[1:]:
        if a.startswith('--allow'):
            allow = set(x.strip() for x in a.split('=', 1)[1].split(',') if x.strip())
    base = args[0] if args else 'HEAD~1'
    head = args[1] if len(args) > 1 else 'HEAD'

    b = cards_at(base)
    h = cards_at(head)
    changed = 0
    foreign = []
    for key, card in h.items():
        old = b.get(key)
        if old is None:
            continue
        if old == card:
            continue
        changed += 1
        keys = set(old) | set(card)
        diff_fields = sorted(k for k in keys if old.get(k) != card.get(k))
        extra = [k for k in diff_fields if k not in allow]
        if extra:
            foreign.append((key, extra))
    removed = sorted(set(b) - set(h))
    added = sorted(set(h) - set(b))

    print('الأساس %s · الرأس %s' % (base, head))
    print('بطاقات عند الأساس: %d · عند الرأس: %d' % (len(b), len(h)))
    print('بطاقات اتغيّرت فعلًا: %d' % changed)
    print('بطاقات اتغيّر فيها حقل غير %s: %d' % (sorted(allow) or '—', len(foreign)))
    for key, fields in foreign[:20]:
        print('✗ %s · حقول: %s' % (key, ', '.join(fields)))
    print('بطاقات اتشالت: %d %s' % (len(removed), removed[:10]))
    print('بطاقات اتضافت: %d %s' % (len(added), added[:10]))
    if foreign or removed or added:
        print('RESULT: FAIL — الفرق مش محصور في الحقول المسموحة')
        return 1
    print('RESULT: OK — كل الفرق في الحقول المسموحة، ومفيش بطاقة اتشالت ولا اتضافت')
    return 0


if __name__ == '__main__':
    sys.exit(main())
