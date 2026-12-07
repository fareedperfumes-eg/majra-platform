#!/usr/bin/env python3
"""يضيف code/code_source/page/page_pdf لصفوف المصادر من ملف المكتبة والـregistry.
لا يغيّر src ولا أي حقل موجود. يقف ويطلّع تعارض لو النص والـregistry اختلفوا."""
import csv, json, glob, os, sys, re
from collections import Counter, defaultdict

ROWS = '/downloads/صفوف-المصادر-1857a10e7-08798133.csv'
REG = '/downloads/src-registry-c99248b7.csv'
TRUSTED = {'madda': 'madda', 'sid_num': 'sid_num', 'lib_code': 'lib_code', 'src_dash': 'src_dash'}
WRITE = '--write' in sys.argv

def load():
    rows = {}
    with open(ROWS, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            key = (r['series'].strip(), r['episode'].strip(), int(r['idx']))
            rows[key] = r
    reg = {}
    with open(REG, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            reg[r['src_id'].strip()] = r['code'].strip()
    return rows, reg

FORMAT_CACHE = {}

def detect_format(raw):
    """يرجّع (indent, ensure_ascii, trailing_newline) اللي بيعيد إنتاج الملف بايت-ببايت."""
    obj = json.loads(raw)
    for ind in (2, 1, 4, None):
        for ea in (False, True):
            for nl in ('\n', ''):
                try:
                    if json.dumps(obj, ensure_ascii=ea, indent=ind) + nl == raw:
                        return (ind, ea, nl)
                except Exception:
                    continue
    return None

def main():
    rows, reg = load()
    stats = Counter(); conflicts = []; nulls = []
    per_series = defaultdict(Counter)
    for f in sorted(glob.glob('content/series/*/e*.json')):
        series = os.path.basename(os.path.dirname(f))
        ep = os.path.basename(f)[:-5]
        d = json.load(open(f, encoding='utf-8'))
        nums = d.get('numbers') or []
        changed = False
        for i, row in enumerate(nums):
            if (row.get('type') or 'source') != 'source':
                continue
            ref = rows.get((series, ep, i))
            if ref is None or (ref['src'] or '') != (row.get('src') or ''):
                stats['row_not_matched'] += 1
                continue
            code = None; source = None
            note = ref['code_notation'].strip()
            if note in TRUSTED and ref['code_parsed'].strip():
                code = ref['code_parsed'].strip(); source = TRUSTED[note]
            else:
                sid = ref['source_id'].strip()
                if sid and sid in reg:
                    code = reg[sid]; source = 'registry'
            # تعارض: كود من النص يخالف الـregistry لنفس الـsource_id
            sid = ref['source_id'].strip()
            if code and sid in reg and reg[sid] != code:
                conflicts.append({'series': series, 'episode': ep, 'idx': i,
                                  'text_code': code, 'registry_code': reg[sid], 'src_id': sid})
                stats['conflict'] += 1
                continue
            page = ref['printed_page'].strip() or None
            if code:
                row['code'] = code; row['code_source'] = source
                stats['code_' + source] += 1
                per_series[series]['code'] += 1
            else:
                row['code'] = None
                stats['code_null'] += 1
                nulls.append({'series': series, 'episode': ep, 'idx': i,
                              'notation': note or 'none', 'source_id': sid, 'src': (row.get('src') or '')[:120]})
                per_series[series]['null'] += 1
            if page and 'page' not in row and 'printed_page' not in row:
                row['page'] = int(page) if page.isdigit() else page
                stats['page'] += 1
                per_series[series]['page'] += 1
            changed = True
        if changed and WRITE:
            raw = open(f, encoding='utf-8').read()
            fmt = detect_format(raw)
            if fmt is None:
                stats['format_unmatched'] += 1
                continue
            ind, ea, nl = fmt
            open(f, 'w', encoding='utf-8').write(
                json.dumps(d, ensure_ascii=ea, indent=ind) + nl)
    print(json.dumps({'stats': stats, 'conflicts': len(conflicts),
                      'per_series': {k: dict(v) for k, v in per_series.items()}}, ensure_ascii=False, indent=1))
    os.makedirs('docs/codemod', exist_ok=True)
    with open('docs/codemod/code-null.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['series', 'episode', 'idx', 'notation', 'source_id', 'src'])
        w.writeheader(); w.writerows(nulls)
    with open('docs/codemod/conflicts.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['series', 'episode', 'idx', 'text_code', 'registry_code', 'src_id'])
        w.writeheader(); w.writerows(conflicts)
    print('wrote docs/codemod/code-null.csv', len(nulls), '· conflicts.csv', len(conflicts))

if __name__ == '__main__':
    main()
