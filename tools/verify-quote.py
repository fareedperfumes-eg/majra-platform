#!/usr/bin/env python3
"""verify-quote.py -- is this quote really on the page I wrote down?

Give it a PDF, a quote, and the page number you wrote in the card. It answers:

  1. which PDF page the quote is really on   (contiguous match on decoded text)
  2. whether the quote is contiguous          (word level, after normalising
                                               spaces, line breaks, hyphenation,
                                               Arabic letter forms and digits)
  3. whether your page number is right        (compares PDF page and printed folio
                                               read off the page footer)
  4. which hit to believe when there are many (body beats index / table of contents)

Why it exists: a fixed PDF-page -> printed-page offset is not safe. On v15 the
offset moved 19 times out of 135 cards. Locating the quote and reading the folio
off the page footer is the method that survived, so it lives here.

Usage
  python3 tools/verify-quote.py --pdf book.pdf --quote "..." --page 42
  python3 tools/verify-quote.py --pdf book.pdf --quote-file q.txt --page 42
  python3 tools/verify-quote.py --pdf book.pdf --batch cards.json \
      --quote-field english_quote --page-field printed_page
  python3 tools/verify-quote.py --pdf book.pdf --quote "..." --render-dir /tmp/pages

Exit codes
  0  contiguous, found, stated page correct
  1  contiguous, found, stated page WRONG (the real page is printed)
  2  not found, or found but not contiguous
  3  usage or input problem

No third party modules. Needs poppler's pdftotext, and pdftoppm for --render-dir.
"""

import argparse
import csv
import json
import os
import re
import subprocess
import sys
import unicodedata

# ---------------------------------------------------------------- normalisation

AR_DIGITS = str.maketrans(
    '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
    '01234567890123456789',
)
AR_FOLD = str.maketrans({
    'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا',
    'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه',
})
# harakat, tatweel, and the quranic marks that sometimes ride along
MARKS = re.compile('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]')
WORD_RE = re.compile(r'[0-9a-z\u0621-\u064a]+')


def fold(s):
    """Case, digit, ligature and Arabic letter-form folding. NFKC first, because
    PDFs typeset with a substitute Arabic font carry presentation forms."""
    s = unicodedata.normalize('NFKC', s)
    s = s.translate(AR_DIGITS)
    s = MARKS.sub('', s)
    return s.translate(AR_FOLD).lower()


def tokens(s):
    return WORD_RE.findall(fold(s))


def squash(s):
    return ''.join(tokens(s))


def norm_page(p):
    return re.sub(r'[\s\u200e\u200f\u202a-\u202e]', '', str(p)).replace('–', '-').replace('—', '-')


def page_equiv(a, b):
    """9-3 == 09-3 == 9-3; 12 == 012."""
    if a is None or b is None:
        return False

    def canon(x):
        x = norm_page(x).lower()
        return '-'.join(str(int(p)) if p.isdigit() else p for p in x.split('-') if p != '')

    return canon(a) == canon(b)


# ---------------------------------------------------------------- pdf reading


def pdf_pages(pdf, layout=False):
    cmd = ['pdftotext', '-enc', 'UTF-8']
    if layout:
        cmd.append('-layout')
    cmd += [pdf, '-']
    try:
        out = subprocess.run(cmd, capture_output=True)
    except FileNotFoundError:
        sys.exit('pdftotext not found: install poppler-utils')
    if out.returncode != 0:
        sys.exit('pdftotext failed: ' + out.stderr.decode('utf-8', 'replace')[:400])
    pages = out.stdout.decode('utf-8', 'replace').split('\f')
    if pages and not pages[-1].strip():
        pages.pop()
    return pages


FOLIO_RE = re.compile(r'([A-Za-z]{0,2}\s*-?\s*[0-9]{1,4}(?:\s*-\s*[0-9]{1,3})?)')


def folio(text):
    """The printed page number: the last short all-number line on the page."""
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    for line in reversed(lines[-5:]):
        m = FOLIO_RE.fullmatch(fold(line).strip())
        if m:
            return re.sub(r'\s+', '', m.group(1))
    return None


TOC_HEAD = re.compile(
    r'(table of contents|^\s*contents\b|^\s*index\b|فهرس|المحتويات|قائمة الجداول|قائمة الأشكال)',
    re.I | re.M,
)


def page_penalty(text):
    """Higher means 'less likely to be the body page'. Used to break ties."""
    pen = 0
    if TOC_HEAD.search(text[:500]):
        pen += 60
    pen += min(30, 3 * len(re.findall(r'\.{4,}|…{2,}|·{4,}', text)))
    lines = [l for l in text.splitlines() if l.strip()]
    if lines:
        numbered = sum(1 for l in lines if re.search(r'[0-9٠-٩]{1,4}\s*$', l))
        pen += min(40, (100 * numbered // len(lines)) // 2)
    return pen


def find_runs(hay, needle):
    """Every start index where needle appears as a contiguous run in hay."""
    n, m = len(hay), len(needle)
    if m == 0 or m > n:
        return []
    hits = []
    first = needle[0]
    for i in range(n - m + 1):
        if hay[i] == first and hay[i:i + m] == needle:
            hits.append(i)
    return hits


# ---------------------------------------------------------------- the check


def analyse(pages, quote, render_pdf=None, render_dir=None, dpi=200):
    qt = tokens(quote)
    qs = ''.join(qt)
    result = {'quote_tokens': len(qt), 'hits': []}
    if len(qt) < 3:
        result['warning'] = 'quote is shorter than 3 words; matching it proves little'

    for page_no, text in enumerate(pages, start=1):
        pt = tokens(text)
        if not pt:
            continue
        hit = None
        runs = find_runs(pt, qt)
        if runs:
            hit = {'state': 'contiguous', 'at': runs[0]}
        elif qs and qs in ''.join(pt):
            # the layer glues or splits words: no word-level run, but the
            # characters are all there in order. Common in Arabic and in old
            # typewritten manuals.
            hit = {'state': 'contiguous_glued', 'at': None}
        else:
            k = max(3, min(8, len(qt) // 3))
            head, tail = find_runs(pt, qt[:k]), find_runs(pt, qt[-k:])
            if head and tail:
                hi, ti = head[0], tail[-1]
                gap = pt[hi + k:ti] if ti >= hi + k else []
                hit = {
                    'state': 'non_contiguous',
                    'at': hi,
                    'head_at': hi,
                    'tail_at': ti,
                    'gap_tokens': len(gap),
                    'gap_sample': ' '.join(gap[:12]),
                }
        if hit:
            hit['pdf_page'] = page_no
            hit['printed_page'] = folio(text)
            hit['penalty'] = page_penalty(text)
            result['hits'].append(hit)

    order = {'contiguous': 0, 'contiguous_glued': 1, 'non_contiguous': 2}
    result['hits'].sort(key=lambda h: (order[h['state']], h['penalty'], h['pdf_page']))
    best = result['hits'][0] if result['hits'] else None
    result['best'] = best
    result['found_pages'] = [h['pdf_page'] for h in result['hits']]
    result['verdict'] = best['state'] if best else 'not_found'
    result['body_page'] = None
    if best:
        body = [h for h in result['hits'] if h['state'] == best['state']]
        result['body_page'] = min(body, key=lambda h: (h['penalty'], h['pdf_page']))['pdf_page']

    if best and render_pdf and render_dir:
        result['render'] = render(render_pdf, best['pdf_page'], render_dir, dpi)
    return result


def render(pdf, page, outdir, dpi):
    os.makedirs(outdir, exist_ok=True)
    stem = os.path.splitext(os.path.basename(pdf))[0]
    base = os.path.join(outdir, '%s-p%03d' % (stem, page))
    subprocess.run(
        ['pdftoppm', '-r', str(dpi), '-png', '-singlefile',
         '-f', str(page), '-l', str(page), pdf, base],
        capture_output=True,
    )
    for ext in ('.png', '.ppm'):
        if os.path.exists(base + ext):
            return base + ext
    return None


def page_verdict(result, stated):
    if stated is None or str(stated).strip() == '':
        return 'not_checked'
    best = result['best']
    if not best:
        return 'unknown'
    if page_equiv(stated, best['printed_page']) or page_equiv(stated, best['pdf_page']):
        return 'ok'
    return 'wrong'


# ---------------------------------------------------------------- reporting

STATE_LINE = {
    'contiguous': 'OK      contiguous (word-level run)',
    'contiguous_glued': 'WARN    contiguous in characters, but the text layer glues or '
                        'splits words -- read the page by eye before trusting it',
    'non_contiguous': 'FAIL    NOT contiguous: the opening and closing words are on this page '
                      'but the middle is not (the quote was stitched from separate places)',
    'not_found': 'FAIL    not found on any page',
}


def report_text(result, label, stated):
    out = ['QUOTE' if not label else 'QUOTE [%s]' % label]
    best = result['best']
    if not best:
        out.append('  ' + STATE_LINE['not_found'])
        return '\n'.join(out)
    out.append('  ' + STATE_LINE[best['state']] + ' (%d words)' % result['quote_tokens'])
    out.append('  real page        PDF page %d, printed %s'
               % (best['pdf_page'], best['printed_page'] or '(no folio found)'))
    if result['verdict'] == 'non_contiguous':
        out.append('  missing middle   %d tokens between the anchors; the page says: %s'
                   % (best['gap_tokens'], best['gap_sample'] or '(nothing)'))
    if len(result['found_pages']) > 1:
        out.append('  also on          %s (body page chosen: %s)'
                   % (', '.join(str(p) for p in result['found_pages'] if p != best['pdf_page']),
                      result['body_page']))
    pv = page_verdict(result, stated)
    if pv == 'ok':
        out.append('  stated page %s   OK' % stated)
    elif pv == 'wrong':
        out.append('  stated page %s   WRONG -- should be %s (PDF page %d)'
                   % (stated, best['printed_page'], best['pdf_page']))
    if result.get('render'):
        out.append('  render           %s' % result['render'])
    return '\n'.join(out)


def load_batch(path):
    ext = os.path.splitext(path)[1].lower()
    if ext == '.json':
        data = json.load(open(path, encoding='utf-8'))
        if isinstance(data, dict):
            for key in ('cards', 'items', 'rows', 'quotes'):
                if key in data:
                    data = data[key]
                    break
        if not isinstance(data, list):
            sys.exit('batch json must be a list, or an object with cards/items/rows')
        return data
    rows = []
    with open(path, encoding='utf-8', newline='') as fh:
        for row in csv.DictReader(fh, delimiter='\t' if ext in ('.tsv', '.tab') else ','):
            rows.append(row)
    return rows


def main():
    ap = argparse.ArgumentParser(
        description='Verify that a quote is contiguous and on the page you wrote.')
    ap.add_argument('--pdf', required=True)
    ap.add_argument('--quote')
    ap.add_argument('--quote-file')
    ap.add_argument('--page', help='the page number you wrote in the card')
    ap.add_argument('--batch', help='json list or csv/tsv of quotes')
    ap.add_argument('--quote-field', default='english_quote')
    ap.add_argument('--page-field', default='printed_page')
    ap.add_argument('--label-field', default='id')
    ap.add_argument('--layout', action='store_true', help='pdftotext -layout (columns kept apart)')
    ap.add_argument('--render-dir', help='write a 200 dpi png of the matched page here')
    ap.add_argument('--dpi', type=int, default=200)
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--quiet', action='store_true', help='batch: only print problems')
    args = ap.parse_args()

    if not os.path.exists(args.pdf):
        sys.exit('no such pdf: ' + args.pdf)
    if not args.batch and not (args.quote or args.quote_file):
        ap.error('give --quote, --quote-file or --batch')

    pages = pdf_pages(args.pdf, layout=args.layout)

    if args.batch:
        rows = load_batch(args.batch)
        results = []
        bad = 0
        for row in rows:
            quote = row.get(args.quote_field) or ''
            stated = row.get(args.page_field)
            label = row.get(args.label_field) or ''
            res = analyse(pages, quote, args.pdf, args.render_dir, args.dpi)
            res['stated_page'] = stated
            res['page_check'] = page_verdict(res, stated)
            res['label'] = label
            results.append(res)
            problem = res['verdict'] != 'contiguous' or res['page_check'] == 'wrong'
            if problem:
                bad += 1
            if not args.quiet or problem:
                if not args.json:
                    print(report_text(res, label, stated))
                    print()
        if args.json:
            print(json.dumps({'count': len(results), 'problems': bad, 'results': results},
                             ensure_ascii=False, indent=1))
        else:
            contig = sum(1 for r in results if r['verdict'] == 'contiguous')
            glued = sum(1 for r in results if r['verdict'] == 'contiguous_glued')
            nonc = sum(1 for r in results if r['verdict'] == 'non_contiguous')
            gone = sum(1 for r in results if r['verdict'] == 'not_found')
            wrong = sum(1 for r in results if r['page_check'] == 'wrong')
            print('=' * 62)
            print('SUMMARY  %d quotes from %s' % (len(results), os.path.basename(args.pdf)))
            print('  contiguous          %d of %d' % (contig, len(results)))
            print('  glued layer         %d of %d  (verify by eye)' % (glued, len(results)))
            print('  NOT contiguous      %d of %d  (fix or shorten the quote)' % (nonc, len(results)))
            print('  not found           %d of %d' % (gone, len(results)))
            print('  page number wrong   %d of %d' % (wrong, len(results)))
        return 0 if bad == 0 else 2

    quote = open(args.quote_file, encoding='utf-8').read() if args.quote_file else args.quote
    res = analyse(pages, quote, args.pdf, args.render_dir, args.dpi)
    res['stated_page'] = args.page
    res['page_check'] = page_verdict(res, args.page)
    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=1))
    else:
        print(report_text(res, '', args.page))
    if res['verdict'] != 'contiguous':
        return 2
    if res['page_check'] == 'wrong':
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
