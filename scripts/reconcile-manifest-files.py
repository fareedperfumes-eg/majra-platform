#!/usr/bin/env python3
"""reconcile-manifest-files.py — بيان المانيفست مقابل اللي موجود فعلاً على جهاز المنصة.

السؤال اللي بيجاوب عليه: المانيفست بيقول على كل مادة إنها «موجود ببصمة مطابقة».
الكلام ده بيتقال عن **نسخة المكتبة**. إحنا بنقيس حاجة تانية: النسخة اللي **المنصة** تقدر تفتحها.

فالنتيجة مش اتهام للمكتبة: صف «موجود عند المكتبة ومش عند المنصة» يعني إن التحقق من الصفحة
لازم يجي من المكتبة، مش إن الملف ضاع.

المخارج لكل صف:
  present_at_path   الملف موجود على المسار اللي في المانيفست
  present_by_name   الملف مش على المسار، لكن نفس الاسم موجود في /downloads
  absent_here       مفيش نسخة تقدر المنصة تفتحها
"""
import csv
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "docs/source-manifest.csv")
OUT = os.path.join(ROOT, "docs/manifest-possession-reconciliation.csv")
SEARCH_DIRS = ["/downloads"]


def sha256_of(path):
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
    except OSError:
        return None
    return h.hexdigest()


def key(name):
    """اسم ملف للمقارنة: من غير امتداد ولا لاحقة بصمة ولا رموز."""
    base = os.path.basename(name or "")
    base = re.sub(r"\.[a-z0-9]+$", "", base, flags=re.I)
    base = re.sub(r"-[0-9a-f]{8,}$", "", base, flags=re.I)
    return re.sub(r"[^0-9a-z\u0621-\u064A]+", "", base.lower())


def main():
    # فهرس بصمات الملفات اللي على جهاز المنصة: البصمة هي الدليل، مش الاسم.
    by_sha = {}
    by_key = {}
    for d in SEARCH_DIRS:
        if not os.path.isdir(d):
            continue
        for n in os.listdir(d):
            if not n.lower().endswith(".pdf"):
                continue
            path = os.path.join(d, n)
            sh = sha256_of(path)
            if sh:
                by_sha.setdefault(sh, path)
            by_key.setdefault(key(n), path)

    rows = list(csv.DictReader(open(MANIFEST, encoding="utf-8-sig")))
    out = []
    counts = {}
    claims = {}
    for r in rows:
        code = (r.get("code") or "").strip()
        fp = (r.get("file_path") or "").strip()
        name = os.path.basename((r.get("file") or "").strip() or fp)
        claim = (r.get("file_state") or "").strip()
        verdict = "absent_here"
        where = ""
        sh = (r.get("sha256") or "").strip().lower()
        if fp and os.path.exists(fp):
            verdict, where = "present_at_path", fp
        elif sh and sh in by_sha:
            verdict, where = "present_by_sha", by_sha[sh]
        elif name and key(name) in by_key:
            verdict, where = "present_by_name", by_key[key(name)]
        counts[verdict] = counts.get(verdict, 0) + 1
        claims[claim] = claims.get(claim, 0) + 1
        out.append({
            "code": code,
            "file": name,
            "library_root": r.get("library_root", ""),
            "manifest_file_state": claim,
            "sha256": r.get("sha256", ""),
            "platform_verdict": verdict,
            "platform_path": where,
        })

    with open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)

    print("صفوف المانيفست:", len(out))
    print("حكم المنصة على الحضور:", counts)
    print("بيان المانيفست:", claims)
    absent_claim_present = [r for r in out
                            if r["platform_verdict"] == "absent_here"
                            and "موجود" in r["manifest_file_state"]]
    print("صفوف المانيفست بيقول «موجود» والمنصة مش شايفة نسخة:", len(absent_claim_present))
    if absent_claim_present:
        sample = ", ".join(r["code"] for r in absent_claim_present[:15])
        print("  منها أكواد:", sample)
    print("الملف:", os.path.relpath(OUT, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
