#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة أرقام البطاقات (C-0xxx).

قرار المالك ١١ ديسمبر ٢٠٢٦ بعد تعارض C-0881–C-0887 بين ملفَي دفعتين:
السجل docs/card-id-ledger.csv هو المرجع الوحيد لأرقام C-0xxx، والبوابة
تفشل لو رقم اتكرر أو اتستخدم في مكانين، أو لو رقم في الشجرة مش مسجّل.

الوحدة (unit_id) مش داخلة في الحكم: ٨٨٧٣ بطاقة معرّفها الوحدة بس،
وده تصميم مش نقص. اللي بيتحاكم هنا هو C-0xxx وحده.
"""
import csv
import io
import json
import glob
import os
import re
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEDGER = os.path.join(ROOT, 'docs/card-id-ledger.csv')
REF_RE = re.compile(r'^C-\d{4}$')


def read_ledger():
    if not os.path.exists(LEDGER):
        return None
    rows = []
    with io.open(LEDGER, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            cid = (r.get('card_id') or '').strip()
            if cid:
                rows.append(r)
    return rows


def read_tree():
    out = []
    for p in sorted(glob.glob(os.path.join(ROOT, 'content/encyclopedia/*/*/cards.json'))):
        chapter = p.split('encyclopedia/')[-1].rsplit('/cards.json', 1)[0]
        d = json.load(io.open(p, encoding='utf-8'))
        for c in d.get('cards') or []:
            ref = str(c.get('ref') or '').strip()
            if ref:
                out.append((ref, chapter, str(c.get('unit_id') or ''), str(c.get('type') or '')))
    return out


def main():
    ledger = read_ledger()
    if ledger is None:
        print('RESULT: FAIL — مفيش سجل أرقام: docs/card-id-ledger.csv')
        return 1
    tree = read_tree()

    ledger_ids = defaultdict(list)
    for r in ledger:
        ledger_ids[r['card_id'].strip()].append(r)

    bad = []
    for cid, rows in ledger_ids.items():
        if len(rows) > 1:
            bad.append('السجل فيه الرقم %s %d مرة (سطور %s)' % (cid, len(rows), [x.get('source', '') for x in rows]))
        if not REF_RE.match(cid):
            bad.append('الرقم «%s» في السجل مش بالشكل C-0000' % cid)

    tree_ids = defaultdict(list)
    for ref, chapter, unit, typ in tree:
        tree_ids[ref].append((chapter, unit, typ))
    for ref, places in tree_ids.items():
        if len(places) > 1:
            bad.append('الرقم %s مستخدم %d مرة في الشجرة: %s' % (ref, len(places), [p[0] for p in places]))

    unregistered = sorted(ref for ref in tree_ids if ref not in ledger_ids)
    for ref in unregistered[:20]:
        bad.append('الرقم %s في الشجرة ومش في السجل (%s)' % (ref, tree_ids[ref][0][0]))
    if len(unregistered) > 20:
        bad.append('... و%d رقم تاني مش في السجل' % (len(unregistered) - 20))

    for ref, places in tree_ids.items():
        if ref not in ledger_ids:
            continue
        lrow = ledger_ids[ref][0]
        lunit = (lrow.get('unit_id') or '').strip()
        for _chapter, unit, _typ in places:
            if lunit and unit and lunit != unit:
                bad.append('الرقم %s في السجل على وحدة %s وفي الشجرة على %s' % (ref, lunit, unit))

    print('السجل: %d صف · الشجرة: %d بطاقة برقم C-0xxx · مش مسجّل: %d'
          % (len(ledger), len(tree_ids), len(unregistered)))
    for b in bad[:40]:
        print('✗ ' + b)
    if bad:
        print('RESULT: FAIL — أرقام البطاقات: %d مخالفة' % len(bad))
        return 1
    import json as _j
    print('COVERAGE ' + _j.dumps({'gate': 'card-ids', 'measured': len(tree_ids), 'total': len(tree_ids), 'status': 'ok', 'reason': ''}, ensure_ascii=False))
    print('RESULT: OK — كل رقم C-0xxx في الشجرة مسجّل مرة واحدة، ومفيش تكرار ولا تعارض وحدة')
    return 0


if __name__ == '__main__':
    sys.exit(main())
