#!/usr/bin/env python3
"""Probe page-number offsets for rows in page-number-map.csv whose offset_kind is unknown.

Usage: python3 offset_probe.py [--shape-unknown] [--limit N]

For each target row: take 6 sample pages (2, 20%, 40%, 60%, 80%, last), read the
first 3 and last 3 lines, normalise Arabic-Indic digits, and look for integer or
composite page numbers. A delta (pdf_page - printed) that holds on >=4 of the 6
pages is a candidate offset.

States written to the output:
  constant               one delta on >=4 pages
  per_chapter            two or more deltas, each on >=2 pages
  shift_inside_document  two deltas that split the page range into contiguous runs
  no_text_layer          pdftotext returns (almost) nothing -> not "no pagination"
  no_pagination          text present, but no numbers near the page edges
  ambiguous              numbers present, no delta pattern
  unreadable             pdfinfo fails / no page count
"""
import csv
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict

MAP = '/downloads/maktaba/docs/page-number-map.csv'
CAT = '/downloads/library-catalogue-2026-12-08.csv'
OUT = '/downloads/maktaba/docs/offset-probe.csv'
AR2EN = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')

R_COMP = re.compile(r'([A-Z]{0,3}\.?\d{1,2}[-.]\d{1,3})\s*$')
R_INT = re.compile(r'(?<!\d)(\d{1,4})(?!\d)')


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


def edges(page_text):
    lines = [l.strip() for l in page_text.translate(AR2EN).splitlines() if l.strip()]
    if not lines:
        return [], []
    return lines[:3], lines[-3:]


def numbers_in(lines):
    ints, comps = [], []
    for line in lines:
        m = R_COMP.search(line)
        if m:
            comps.append(m.group(1))
        for tok in R_INT.findall(line):
            ints.append(int(tok))
    return ints, comps


def probe(path, n):
    txt = subprocess.run(['pdftotext', '-layout', path, '-'],
                         capture_output=True, text=True).stdout
    pages = txt.split('\f')
    letters = sum(len(p.strip()) for p in pages[:n])
    if letters < n * 20:
        return {'state': 'no_text_layer', 'note': f'{letters} chars over {n} pages', 'per_page': {}}
    per_page = {}
    for pg in sample_pages(n):
        if pg - 1 >= len(pages):
            continue
        head, tail = edges(pages[pg - 1])
        ints, comps = numbers_in(head + tail)
        deltas = set()
        for v in ints:
            d = pg - v
            if abs(d) <= 2000:
                deltas.add(d)
        for c in comps:
            m = re.search(r'(\d{1,3})$', c)
            if m:
                d = pg - int(m.group(1))
                if abs(d) <= 2000:
                    deltas.add(d)
        per_page[pg] = {'deltas': sorted(deltas), 'comps': comps[:3]}
    if not any(v['deltas'] for v in per_page.values()):
        return {'state': 'no_pagination', 'note': 'text present, no numbers at page edges', 'per_page': per_page}
    counts = Counter()
    for pg, v in per_page.items():
        for d in v['deltas']:
            counts[d] += 1
    strong = [d for d, c in counts.most_common() if c >= 4]
    medium = [d for d, c in counts.most_common() if c >= 2]
    if len(strong) == 1:
        return {'state': 'constant', 'offsets': [strong[0]], 'support': counts[strong[0]],
                'note': f'{counts[strong[0]]}/{len(per_page)} pages', 'per_page': per_page}
    if len(medium) >= 2:
        return {'state': 'per_chapter', 'offsets': medium, 'support': {d: counts[d] for d in medium},
                'note': 'multiple deltas', 'per_page': per_page}
    if strong:
        return {'state': 'ambiguous', 'offsets': strong,
                'note': f'several strong deltas {strong}', 'per_page': per_page}
    return {'state': 'ambiguous', 'offsets': medium,
            'note': f'weak signal {dict(counts.most_common(3))}', 'per_page': per_page}


def main():
    shape_unknown_only = '--shape-unknown' in sys.argv
    limit = None
    if '--limit' in sys.argv:
        limit = int(sys.argv[sys.argv.index('--limit') + 1])
    rows = list(csv.DictReader(open(MAP, encoding='utf-8-sig')))
    targets = [r for r in rows if (r.get('offset_kind') or '') == 'unknown']
    if shape_unknown_only:
        targets = [r for r in targets if r['shape'] == 'unknown']
    if limit:
        targets = targets[:limit]
    files = paths_by_code()
    done = []
    with open(OUT, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['code', 'state', 'offsets', 'support', 'pages', 'note'])
        for i, r in enumerate(targets, 1):
            code = r['code'].strip()
            cand = files.get(code)
            if not cand:
                w.writerow([code, 'no_file', '', '', '', ''])
                continue
            path = cand[0]
            info = subprocess.run(['pdfinfo', path], capture_output=True, text=True)
            m = re.search(r'Pages:\s+(\d+)', info.stdout)
            if info.returncode != 0 or not m:
                w.writerow([code, 'unreadable', '', '', '', (info.stderr.strip() or '')[:80]])
                f.flush()
                continue
            n = int(m.group(1))
            res = probe(path, n)
            w.writerow([code, res['state'], ';'.join(map(str, res.get('offsets', []))),
                        str(res.get('support', '')), n, res.get('note', '')])
            f.flush()
            done.append((code, res, n))
            print(f"{i}/{len(targets)} {code} -> {res['state']} {res.get('offsets','')} ({res.get('note','')})", flush=True)
    print('wrote', OUT, len(done), 'rows')


if __name__ == '__main__':
    main()
