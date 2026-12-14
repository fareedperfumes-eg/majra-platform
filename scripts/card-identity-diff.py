#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/card-identity-diff.py — جدول هوية البطاقات: قبل/بعد، بالمضمون مش بالاسم.

المشكلة اللي بتحلها: إعادة الترقيم بتغيّر `unit_id` والاسم بيتحرك، فالبحث بالاسم
بيقول «البطاقة اختفت» وهي موجودة، أو «موجودة» وهي بطاقة تانية. الهوية هي المتن.

الاستخدام:
  python3 scripts/card-identity-diff.py                 # الشجرة الحالية ضد HEAD
  python3 scripts/card-identity-diff.py --base <rev>    # ضد أي كوميت

المخرَج: لكل بطاقة في الأساس → أقرب بطاقة في الشجرة بتشابه ≥ ٠٫٩٥، أو «(مفيش)».
البطاقات اللي مالهاش مثيل = المحذوفة. واللي ظهرت من غير أصل = المضافة.
"""
import json, os, subprocess, sys, difflib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = 'HEAD'
if '--base' in sys.argv:
    base = sys.argv[sys.argv.index('--base') + 1]
THRESH = 0.95


def text(c):
    return '%s %s' % (c.get('title') or '', c.get('body') or '')


def cards_at(rev, path):
    try:
        raw = subprocess.run(['git', 'show', '%s:%s' % (rev, path)], cwd=ROOT,
                             capture_output=True, text=True, check=True).stdout
    except subprocess.CalledProcessError:
        return []
    return json.loads(raw).get('cards') or []


changed = subprocess.run(['git', 'diff', '--name-only', base, '--', 'content/encyclopedia'],
                         cwd=ROOT, capture_output=True, text=True).stdout.split()
moved = deleted = added = 0
for rel in changed:
    if not rel.endswith('cards.json'):
        continue
    before = cards_at(base, rel)
    try:
        after = json.load(open(os.path.join(ROOT, rel), encoding='utf-8')).get('cards') or []
    except FileNotFoundError:
        after = []
    if not before:
        continue
    used = set()
    rows = []
    for o in before:
        best, ratio = None, 0.0
        for n in after:
            if id(n) in used:
                continue
            r = difflib.SequenceMatcher(None, text(o), text(n)).ratio()
            if r > ratio:
                best, ratio = n, r
        if best is not None and ratio >= THRESH:
            used.add(id(best))
            rows.append((o, best, ratio))
            if o.get('unit_id') != best.get('unit_id') or o.get('ref') != best.get('ref'):
                moved += 1
        else:
            rows.append((o, None, ratio))
            deleted += 1
    for n in after:
        if id(n) not in used:
            added += 1
    if any(b is None for _, b, _ in rows):
        print('== %s' % rel)
        for o, n, r in rows:
            if n is None:
                label = 'محذوفة' if r < 0.5 else 'متكتبة من جديد (مش محذوفة)'
                print('  %s %s → (مفيش مثيل ≥٠٫٩٥) sim=%.2f  ← %s' % (o.get('unit_id'), o.get('ref'), r, label))
            elif o.get('unit_id') != n.get('unit_id') or o.get('ref') != n.get('ref'):
                print('  %s %s → %s %s  sim=%.2f' % (o.get('unit_id'), o.get('ref'),
                                                      n.get('unit_id'), n.get('ref'), r))
print('إعادة ترقيم: %d · بلا مثيل ≥٠٫٩٥ (محذوفة أو متكتبة): %d · مضافة: %d · ملفات متغيرة: %d' % (moved, deleted, added, len(changed)))
