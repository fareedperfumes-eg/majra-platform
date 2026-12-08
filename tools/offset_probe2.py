#!/usr/bin/env python3
"""Composite-aware page-number probe (v2).

Reads codes to probe either from the map (offset_kind=unknown) or from the
previous probe output (state=ambiguous), then for each code samples 6 pages and
parses page numbers as COMPOSITE units first (chapter-page, appendix-page,
section-page), falling back to plain integers.

Offsets are computed per PREFIX (chapter / appendix / section), never globally.
A prefix with one sample only is reported as `per_chapter (1 sample)`.

Usage:
  python3 offset_probe2.py --from-ambiguous
  python3 offset_probe2.py --shape-unknown
"""
import csv
import os
import re
import subprocess
import sys
from collections import defaultdict

MAP = '/downloads/maktaba/docs/page-number-map.csv'
CAT = '/downloads/library-catalogue-2026-12-08.csv'
PREV = '/downloads/maktaba/docs/offset-probe.csv'
OUT = '/downloads/maktaba/docs/offset-probe2.csv'
AR2EN = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')

# prefix-page: 4-6, 2-20, D-31, A-16, E-3, 15.1-4, 43-1, 15-14, 15-iv, 20-321
R_COMPOSITE = re.compile(r'(?<![A-Za-z0-9])([A-Z]{1,3}|[0-9]{1,2}(?:\.[0-9]{1,2})?)\s*[-–—]\s*([ivxlc]{1,5}|\d{1,3})(?![0-9])')
R_PLAIN = re.compile(r'(?<![0-9\-–])(\d{1,4})(?![0-9])')
ROMAN = {'i': 1, 'ii': 2, 'iii': 3, 'iv': 4, 'v': 5, 'vi': 6, 'vii': 7,
         'viii': 8, 'ix': 9, 'x': 10, 'xi': 11, 'xii': 12, 'xiii': 13,
         'xiv': 14, 'xv': 15, 'xvi': 16, 'xvii': 17, 'xviii': 18, 'xix': 19, 'xx': 20}


def paths_by_code():
    out = defaultdict(list)
    for r in csv.DictReader(open(CAT, encoding='utf-8-sig')):
        p = r['path']
        p = p if p.startswith('/') else '/downloads/maktaba/' + p
        if os.path.exists(p):
            out[r['code'].strip()].append(p)
    return out


def sample_pages(n):
    cand = [2, round(n * 0.2), round(n * 0.4), round(n * 0.6), round(n * 0.8), n]
    seen, out = set(), []
    for p in cand:
        p = max(1, min(n, int(p)))
        if p not in seen:
            seen.add(p)
            out.append(p)
    return out


def parse_edges(page_text):
    lines = [l.strip() for l in page_text.translate(AR2EN).splitlines() if l.strip()]
    if not lines:
        return [], []
    return lines[:3], lines[-3:]


def numbers_in(lines):
    comps, plains = [], []
    for line in lines:
        for m in R_COMPOSITE.finditer(line):
            prefix, page = m.group(1), m.group(2)
            if page.lower() in ROMAN:
                comps.append((prefix, ROMAN[page.lower()], m.group(0)))
            else:
                comps.append((prefix, int(page), m.group(0)))
        stripped = R_COMPOSITE.sub(' ', line)
        for m in R_PLAIN.finditer(stripped):
            plains.append(int(m.group(1)))
    return comps, plains


def probe(path, n):
    txt = subprocess.run(['pdftotext', '-layout', path, '-'],
                         capture_output=True, text=True).stdout
    pages = txt.split('\f')
    letters = sum(len(p.strip()) for p in pages[:n])
    if letters < n * 20:
        return {'state': 'no_text_layer', 'note': f'{letters} chars / {n} pages', 'by_prefix': {}, 'plain': {}}
    by_prefix = defaultdict(list)   # prefix -> [(pdfpage, page, delta, token)]
    plain = defaultdict(list)       # delta -> [pdfpage]
    for pg in sample_pages(n):
        if pg - 1 >= len(pages):
            continue
        head, tail = parse_edges(pages[pg - 1])
        comps, plains = numbers_in(head + tail)
        seen = set()
        for prefix, page, tok in comps:
            if prefix in seen:
                continue
            seen.add(prefix)
            by_prefix[prefix].append((pg, page, pg - page, tok))
        for v in plains:
            d = pg - v
            if abs(d) <= 400:
                plain[d].append(pg)
    if not by_prefix and not plain:
        return {'state': 'no_pagination', 'note': 'text present, no numbers at edges', 'by_prefix': {}, 'plain': {}}

    prefixes = {p: v for p, v in by_prefix.items()}
    result = {'by_prefix': prefixes, 'plain': dict(plain)}

    # a single prefix with >=3 samples and one consistent delta -> constant
    if len(prefixes) == 1:
        (prefix, samples), = prefixes.items()
        deltas = {s[2] for s in samples}
        if len(samples) >= 3 and len(deltas) == 1:
            result.update(state='constant', offsets=f'{prefix}:{samples[0][2]}',
                          note=f'بادئة واحدة {prefix} على {len(samples)} صفحات')
            return result
        if len(deltas) > 1 and len(samples) >= 3:
            result.update(state='shift_inside_document',
                          offsets=';'.join(f'{prefix}:{d}' for d in sorted(deltas)),
                          note=f'نفس البادئة {prefix} بإزاحات مختلفة {sorted(deltas)}')
            return result
    if len(prefixes) >= 2:
        parts = []
        for prefix, samples in sorted(prefixes.items()):
            deltas = sorted({s[2] for s in samples})
            tag = '' if len(samples) >= 2 else ' (1 sample)'
            parts.append(f'{prefix}:{"|".join(str(d) for d in deltas)}{tag}')
        state = 'per_chapter' if len(prefixes) >= 2 else 'ambiguous'
        result.update(state=state, offsets=';'.join(parts),
                      note=f'{len(prefixes)} بادئات · عينات: ' +
                           ', '.join(f'{p}={len(s)}' for p, s in sorted(prefixes.items())))
        return result
    # fall back to plain integers
    if plain:
        top = sorted(plain.items(), key=lambda kv: -len(kv[1]))
        d, pgs = top[0]
        if len(pgs) >= 4:
            result.update(state='constant', offsets=str(d), note=f'أرقام عادية: {len(pgs)} صفحات')
        elif len(pgs) >= 2 and len(top) > 1:
            result.update(state='per_chapter', offsets=';'.join(str(x[0]) for x in top[:3]),
                          note='أرقام عادية بإزاحات متعددة')
        else:
            result.update(state='ambiguous', offsets='', note=f'إشارة ضعيفة {top[:2]}')
        return result
    result.update(state='ambiguous', offsets='', note='بادئة واحدة بعينة واحدة')
    return result


def targets():
    files = paths_by_code()
    rows = list(csv.DictReader(open(MAP, encoding='utf-8-sig')))
    if '--from-ambiguous' in sys.argv:
        prev = [r for r in csv.DictReader(open(PREV, encoding='utf-8-sig')) if r['state'] == 'ambiguous']
        return [(r['code'], files.get(r['code'], [None])[0]) for r in prev]
    sel = [r for r in rows if (r.get('offset_kind') or '') == 'unknown']
    if '--shape-unknown' in sys.argv:
        sel = [r for r in sel if r['shape'] == 'unknown']
    return [(r['code'].strip(), files.get(r['code'].strip(), [None])[0]) for r in sel]


def main():
    with open(OUT, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['code', 'state', 'offsets', 'pages', 'note'])
        for i, (code, path) in enumerate(targets(), 1):
            if not path:
                w.writerow([code, 'no_file', '', '', ''])
                continue
            info = subprocess.run(['pdfinfo', path], capture_output=True, text=True)
            m = re.search(r'Pages:\s+(\d+)', info.stdout)
            if not m:
                w.writerow([code, 'unreadable', '', '', info.stderr.strip()[:70]])
                f.flush()
                continue
            n = int(m.group(1))
            res = probe(path, n)
            w.writerow([code, res['state'], res.get('offsets', ''), n, res.get('note', '')])
            f.flush()
            print(f"{i} {code} -> {res['state']} {res.get('offsets','')} | {res.get('note','')}", flush=True)
    print('wrote', OUT)


if __name__ == '__main__':
    main()
