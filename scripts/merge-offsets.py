#!/usr/bin/env python3
"""يدمج قياسات المكتبة (تدقيق + تغطية) مع صفوف الكاتب في docs/page-offsets.csv.

المفتاح: الكود + الفصل. المكتبة تكسب عند التعارض، وقياس الكاتب بيتسجل في writer_offset.
source: library | writer | both
status: متحقق (اتقاس مرتين واتفق) | جزئي (اتقاس مرة) | متعارض | غير متحقق
"""
import csv, re, sys, glob, os

def rd(p):
    with open(p, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))

def norm(v):
    """يرجّع الإزاحة كرقم باتجاه واحد: PDF = المطبوع + N."""
    v = (v or "").replace("**", "").strip()
    if not v or v in ("—", "-", "–"):
        return None
    if v in ("صفر", "0") or re.fullmatch(r"صفر.*", v):
        return 0
    m = re.match(r"^[+＋]?\s*(\d+)$", v)
    if m:
        return int(m.group(1))
    m = re.match(r"^[−–-]\s*(\d+)$", v)
    if m:
        return -int(m.group(1))
    # صيغ مكتوبة
    m = re.search(r"(?:PDF|printed)\s*=\s*(?:المطبوع|printed)\s*([+＋−–-])\s*(\d+)", v)
    if m:
        n = int(m.group(2))
        return -n if m.group(1) in "−–-" else n
    m = re.search(r"المطبوع\s*=\s*PDF\s*([+＋−–-])\s*(\d+)", v)
    if m:
        n = int(m.group(2))
        return -n if m.group(1) in "+＋" else n
    return None

def library_rows():
    out = {}
    for p in glob.glob("/downloads/تدقيق-الإزاحات-*.csv") + glob.glob("/downloads/تغطية-الإزاحات-*.csv"):
        for r in rd(p):
            code = (r.get("الكود") or "").strip()
            if not code.isdigit():
                continue
            off = norm(r.get("الإزاحة")) 
            if off is None:
                a = norm(r.get("PDF = المطبوع + N"))
                b = norm(r.get("المطبوع = PDF + N"))
                off = a if a is not None else (None if b is None else -b)
            status = (r.get("الحالة") or "").strip()
            ev = (r.get("القياس (الأدلة)") or r.get("القياس النهاردة (٣ أدلة)") or "").strip()
            doc = (r.get("الملف") or "").strip()
            cur = out.get(code)
            cand = {"offset": off, "status": status, "evidence": ev, "doc": doc, "note": (r.get("ملاحظة") or "").strip()}
            if cur is None or (cur["offset"] is None and cand["offset"] is not None) or (cand["status"].startswith("متحقق") and not cur["status"].startswith("متحقق")):
                out[code] = cand
    return out

LIB_VERIFIED = ("متحقق", "متحقق سابقًا", "متحقق (مزدوج)", "مصحّح", "متحقق (نوع)")
LIB_PARTIAL = ("متحقق جزئيًا",)

def main():
    lib = library_rows()
    mine = rd("docs/page-offsets.csv")
    rows = []
    seen = set()
    for r in mine:
        code = r["code"].strip()
        L = lib.get(code)
        w = norm(r["offset"])
        if r.get("status") == "مصحح" and w is not None:
            wstat = "متحقق"
        else:
            wstat = r.get("status") or "غير متحقق"
        if L is None:
            rows.append({**r, "source": "writer", "writer_offset": r["offset"], "library_offset": "",
                         "status": wstat if wstat in ("متحقق", "مصحح") else "غير متحقق",
                         "note": r.get("evidence", "")[:0]})
            seen.add((code, r["chapter"]))
            continue
        lo = L["offset"]
        same = (lo is not None and w is not None and lo == w) or (lo is not None and w is None)
        if lo is not None and w is not None and lo != w:
            status, source = "متعارض", "both"
        elif lo is not None and w is not None:
            status, source = "متحقق", "both"
        elif lo is not None:
            status = "متحقق" if L["status"] in LIB_VERIFIED else ("جزئي" if L["status"] in LIB_PARTIAL else "غير متحقق")
            source = "library"
        else:
            status, source = ("متحقق" if wstat == "متحقق" else "غير متحقق"), "writer"
        rows.append({"code": code, "doc": r["doc"], "chapter": r["chapter"], "offset": L["evidence"] or r["offset"],
                     "evidence": L["evidence"] or r["evidence"], "status": status, "source": source,
                     "writer_offset": r["offset"], "library_offset": (str(lo) if lo is not None else ""),
                     "note": L["note"]})
        seen.add((code, r["chapter"]))
    # أكواد المكتبة اللي مش عندي
    for code, L in sorted(lib.items(), key=lambda x: int(x[0])):
        if any(k[0] == code for k in seen):
            continue
        lo = L["offset"]
        status = "متحقق" if (lo is not None and L["status"] in LIB_VERIFIED) else ("جزئي" if L["status"] in LIB_PARTIAL else "غير متحقق")
        rows.append({"code": code, "doc": L["doc"], "chapter": "", "offset": L["evidence"],
                     "evidence": L["evidence"], "status": status, "source": "library",
                     "writer_offset": "", "library_offset": (str(lo) if lo is not None else ""), "note": L["note"]})
    with open("docs/page-offsets.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["code", "doc", "chapter", "offset", "evidence", "status", "source",
                                          "writer_offset", "library_offset", "note"])
        w.writeheader()
        w.writerows(rows)
    from collections import Counter
    print("صفوف بعد الدمج:", len(rows))
    print(Counter(r["status"] for r in rows))
    print(Counter(r["source"] for r in rows))
    conf = [r for r in rows if r["status"] == "متعارض"]
    print("تعارضات:", len(conf))
    for c in conf[:20]:
        print("  كود", c["code"], "| الكاتب:", c["writer_offset"], "| المكتبة:", c["library_offset"], "|", c["doc"][:50])

if __name__ == "__main__":
    main()
