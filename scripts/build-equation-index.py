#!/usr/bin/env python3
"""يبني فهرسين من ملفات PDF المكتبة:
  docs/equation-pages.csv   — لكل صفحة: هل فيها طبقة نص، وهل فيها علامة معادلة مرقّمة
  docs/page-offsets-auto.csv — إزاحة الفصل مشتقة من تصويت رأس/تذييل الصفحة

الاستخدام:
  PDF_DIR=/path/to/library/pdfs python3 scripts/build-equation-index.py
أسماء الملفات تُقرأ من docs/source-manifest.csv (العمود file).
"""
import csv
import os
import re
import subprocess
import sys

ROOT = os.getcwd()
PDF_DIR = os.environ.get("PDF_DIR", "")
# استثناءات مقصودة: كود -> السبب. أي ملف مش موجود ومش هنا = خطأ قاتل.
EXCLUDED = {}

MARKER = re.compile(r"\(\s*(?:\d+[.\-]\d+[a-z]?|[A-Z]\.\d+|\d{1,3})\s*\)")
PAGELINE = re.compile(r"^\s*((?:I{1,3}|IV|V)\.\d+|\d{1,2}|[A-Z])[.\-](\d{1,3})\s*$")


def manifest_files():
    out = {}
    with open(os.path.join(ROOT, "docs/source-manifest.csv"), encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            code = (row.get("code") or "").strip()
            name = (row.get("file") or "").strip()
            if code and name:
                out[code] = name
    return out


def page_texts(pdf_path):
    txt = subprocess.run(["pdftotext", "-layout", pdf_path, "-"], capture_output=True, check=True).stdout
    return txt.decode("utf-8", "replace").split("\f")


def main():
    if not PDF_DIR:
        print("FAIL: PDF_DIR غير محدد. مثال: PDF_DIR=/downloads python3 scripts/build-equation-index.py")
        return 1
    files = manifest_files()
    pages_rows = []
    missing = []
    used_codes = []
    offsets = {}
    used = 0
    for code, name in sorted(files.items(), key=lambda kv: (len(kv[0]), kv[0])):
        pdf_path = os.path.join(PDF_DIR, name)
        if not os.path.exists(pdf_path):
            if code in EXCLUDED:
                print(f"مستثنى بقصد: {code} - {EXCLUDED[code]}")
            else:
                missing.append((code, pdf_path))
            continue
        used += 1
        used_codes.append(code)
        texts = page_texts(pdf_path)
        votes = {}
        for i, text in enumerate(texts, start=1):
            body = text.strip()
            marker = ""
            if body:
                m = MARKER.search(text)
                if m:
                    g = m.group(0).strip("() ")
                    marker = "plain" if g.isdigit() else "dotted"
            pages_rows.append([code, i, 1 if body else 0, marker])
            if not body:
                continue
            lines = [l for l in text.splitlines() if l.strip()]
            for line in lines[:3] + lines[-3:]:
                m = PAGELINE.match(line)
                if m:
                    ch, pg = m.group(1), int(m.group(2))
                    if 0 < pg < 900:
                        votes.setdefault(ch, {})
                        votes[ch][i - pg] = votes[ch].get(i - pg, 0) + 1
        for ch, counts in votes.items():
            off, n = max(counts.items(), key=lambda kv: kv[1])
            if n >= 2:
                offsets.setdefault(code, []).append([code, ch, off, f"auto: تصويت رأس/تذييل ({n} صفحة)"])

    with open(os.path.join(ROOT, "docs/equation-pages.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["code", "pdf_page", "has_text", "marker"])
        w.writerows(pages_rows)

    with open(os.path.join(ROOT, "docs/page-offsets-auto.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["code", "chapter", "offset", "evidence"])
        for code in sorted(offsets, key=lambda c: (len(c), c)):
            w.writerows(offsets[code])

    print(f"الوثائق المستخدمة ({used}): " + " · ".join(sorted(used_codes, key=lambda c: (len(c), c))))
    outside = [c for c in files if c not in used_codes]
    if outside:
        print(f"خارج الفهرس ({len(outside)} كود من {len(files)}): " + " · ".join(
            f"{c}({EXCLUDED.get(c, 'ملف مش موجود')})" for c in sorted(outside, key=lambda c: (len(c), c))[:20]))
    if missing:
        print(f"FAIL: {len(missing)} ملف مش موجود ومش مستثنى — الفهرسة ناقصة:")
        for c, pth in missing[:20]:
            print(f"  {c}: {pth}")
        return 1
    print(f"RESULT: OK — {used} وثيقة · {len(pages_rows)} صفحة · {sum(len(v) for v in offsets.values())} إزاحة")
    return 0


if __name__ == "__main__":
    sys.exit(main())
