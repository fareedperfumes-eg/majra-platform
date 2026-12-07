"""co_symbols.py — يعلن رموز الحلقة (أكواد جداول/معادلات ورموز رياضية) في حقل symbols.

الفاحص بيشيل الرموز المعلنة قبل عدّ الأرقام، فالأكواد زي VI-5-88 وI-2-1 وSSP1-2.6
والرموز زي Dn50 وd15 مش مقادير ومش محتاجة صف في جدول الأرقام.
يشتغل بعد كل توليد للحلقات: python3 scripts/co_symbols.py
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERIES = "co-s1"

PATTERNS = [
    r"[A-Za-z]{1,4}(?:-\d+)+",          # VI-5-88 · I-2-1 · II-6-32
    r"SSP\d+(?:-\d+(?:\.\d+)?)+",       # SSP1-2.6 · SSP5-8.5
    r"[A-Za-z]{1,3}\d+(?:/\d+)?",       # Dn50 · d15 · W50 · M50 · H1/10 · A1
    r"\d+\.\d+(?=\s*·)",                # أرقام جداول مكتوبة ككود
]


def prose(ep):
    out = []
    for b in ep.get("transcript", []):
        if b.get("ar"):
            out.append(b["ar"])
        if b.get("title"):
            out.append(b["title"])
        for it in b.get("items", []) or []:
            out.append(it.get("ar", "") if isinstance(it, dict) else str(it))
    for s in ep.get("script", {}).get("scenes", []):
        out += [s.get("vo", ""), s.get("screen", "")]
    for q in ep.get("quiz", []):
        out += [q.get("q", ""), q.get("why", "")] + list(q.get("options", []))
    for r in ep.get("rules", []):
        out.append(r.get("rule", ""))
    return out


def symbols_for(ep):
    text = "\n".join(prose(ep))
    found = set()
    for pat in PATTERNS:
        for m in re.finditer(pat, text):
            tok = m.group(0)
            if re.search(r"\d", tok):
                found.add(tok)
    # أرقام الجداول اللي بتتكتب «جدول 9.9» أو «شكل 9.9»
    for m in re.finditer(r"(?:جدول|شكل|معادلة)\s+(\d+\.\d+)", text):
        found.add(m.group(1))
    return sorted(found, key=lambda s: (-len(s), s))


def main():
    d = os.path.join(ROOT, "content", "series", SERIES)
    for i in range(1, 16):
        p = os.path.join(d, "e%d.json" % i)
        if not os.path.exists(p):
            continue
        with open(p, encoding="utf-8") as f:
            ep = json.load(f)
        syms = symbols_for(ep)
        ep["symbols"] = syms
        with open(p, "w", encoding="utf-8") as f:
            json.dump(ep, f, ensure_ascii=False, indent=1)
            f.write("\n")
        print("e%d: %d رمز" % (i, len(syms)))


if __name__ == "__main__":
    main()
