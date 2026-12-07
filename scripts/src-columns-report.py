#!/usr/bin/env python3
"""تقرير جاف عن إمكانية ترحيل صفوف المصادر لعمودين صريحين (code, page).
لا يكتب ولا يغيّر أي ملف — قياس فقط."""
import json, glob, os, re, sys
from collections import defaultdict

CODE_RE = re.compile(r'SRC[\-/_]0*(\d{1,3})\b')
PAGE_AR = re.compile(r'ص(?:فحة)?\s*([0-9]+(?:\s*[-–]\s*[0-9]+)?(?:\.[0-9]+)?)')
PDF_RE = re.compile(r'PDF\s*([0-9]+)')

def parse(row):
    src = str(row.get('src') or '')
    sid = str(row.get('source_id') or '')
    code = None
    m = CODE_RE.search(src) or CODE_RE.search(sid)
    if m:
        code = m.group(1)
    page = None
    kind = None
    m = PAGE_AR.search(src)
    if m:
        page, kind = m.group(1).replace(' ', ''), 'printed'
    else:
        m = PDF_RE.search(src)
        if m:
            page, kind = m.group(1), 'pdf'
    if row.get('printed_page'):
        page, kind = str(row['printed_page']), 'printed_field'
    elif row.get('page'):
        page, kind = str(row['page']), 'page_field'
    return code, page, kind

def main():
    per = defaultdict(lambda: [0, 0, 0, 0])
    for f in sorted(glob.glob('content/series/*/e*.json')):
        sid = os.path.basename(os.path.dirname(f))
        d = json.load(open(f, encoding='utf-8'))
        for r in d.get('numbers') or []:
            if (r.get('type') or 'source') != 'source':
                continue
            code, page, kind = parse(r)
            s = per[sid]
            s[0] += 1
            s[1] += bool(code)
            s[2] += bool(page)
            s[3] += bool(code and page)
    tot = [sum(v[i] for v in per.values()) for i in range(4)]
    print(f"{'series':10} {'rows':>5} {'code':>5} {'page':>5} {'both':>5}")
    for k in sorted(per):
        v = per[k]
        print(f"{k:10} {v[0]:5} {v[1]:5} {v[2]:5} {v[3]:5}")
    print(f"{'TOTAL':10} {tot[0]:5} {tot[1]:5} {tot[2]:5} {tot[3]:5}")
    if len(sys.argv) > 1 and sys.argv[1] == '--json':
        print(json.dumps({'total': tot, 'per_series': {k: v for k, v in per.items()}}, ensure_ascii=False))

if __name__ == '__main__':
    main()
