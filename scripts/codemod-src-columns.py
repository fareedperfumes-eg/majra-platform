#!/usr/bin/env python3
"""يضيف code/code_source/page/page_pdf لصفوف المصادر من ملف المكتبة والـregistry.
لا يغيّر src ولا أي حقل موجود. يقف ويطلّع تعارض لو النص والـregistry اختلفوا."""
import csv, json, glob, os, sys, re
from collections import Counter, defaultdict

ROWS = '/downloads/صفوف-المصادر-1857a10e7-08798133.csv'
REG = '/downloads/src-registry-c99248b7.csv'
TRUSTED = {'madda': 'madda', 'sid_num': 'sid_num', 'lib_code': 'lib_code', 'src_dash': 'src_dash'}
AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
EDITION_PHRASES = ('من الطبعة', 'طبعة PDF', 'ملف الـPDF', 'مفيش أرقام صفحات مطبوعة')
TAIL_PAGE = re.compile(r'—\s*ص\s*(\d+)\s*$')
LOCAL_NUM = re.compile(r'ص\s*\d+\s*[-–]\s*\d+|[IVX]+-\d+-\d+|ص\s*\d+\s*\(')
PDF_PAGE = re.compile(r'ص\s*(\d+)\s*(?:في ملف الـPDF|من الطبعة|طبعة PDF)')


def norm_digits(s):
    return ''.join(str(AR_DIGITS.index(ch)) if ch in AR_DIGITS else ch for ch in s)


def classify_page(src):
    """يرجّع (page, page_source, page_pdf). صفحة بس لو الذيل «— ص <أرقام>» بالظبط."""
    s = norm_digits(src or '')
    if any(e in s for e in EDITION_PHRASES):
        m = PDF_PAGE.search(s)
        num = m.group(1) if m else (re.search(r'(\d{1,4})', s).group(1) if re.search(r'(\d{1,4})', s) else None)
        return None, None, (int(num) if num else None)
    m = TAIL_PAGE.search(s)
    if m:
        n = int(m.group(1))
        return n, ('volume' if n > 999 else 'prose'), None
    return None, None, None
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
                code = None; source = None
                m2 = re.search(r'SRC[\-/]0*(\d+)', str(row.get('source_id') or '')) or \
                     re.search(r'SRC[\-/]0*(\d+)', str(row.get('src') or ''))
                if m2:
                    code = m2.group(1); source = 'src_dash'
                page, page_source, page_pdf = classify_page(row.get('src') or '')
                if code:
                    row['code'] = code; row['code_source'] = source
                    stats['code_src_dash'] += 1
                else:
                    row['code'] = None
                    stats['code_null'] += 1
                if page is not None and 'page' not in row:
                    row['page'] = page; row['page_source'] = page_source
                    stats['page_' + page_source] += 1
                if page_pdf is not None:
                    row['page_pdf'] = page_pdf
                    stats['page_pdf'] += 1
                stats['row_derived'] += 1
                changed = True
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
            page, page_source, page_pdf = classify_page(row.get('src') or '')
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
            if page is not None and 'page' not in row and 'printed_page' not in row:
                row['page'] = page
                row['page_source'] = page_source
                stats['page_' + page_source] += 1
                per_series[series]['page'] += 1
            elif page is None and 'page' not in row and 'printed_page' not in row:
                stats['page_null'] += 1
            if page_pdf is not None:
                row['page_pdf'] = page_pdf
                stats['page_pdf'] += 1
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
