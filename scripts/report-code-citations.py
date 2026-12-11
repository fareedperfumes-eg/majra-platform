#!/usr/bin/env python3
"""scripts/report-code-citations.py — مين بيستشهد بكود مكتبة، وكام بطاقة حيّة.

  python3 scripts/report-code-citations.py 02 13 24
  python3 scripts/report-code-citations.py 02 --quotes     # + مقاييس نص الاقتباس

المصدر: content/encyclopedia/<vol>/<ch>/cards.json، والكود من `source_ref` بصيغة «كود NN · ص N».
«حيّة» = مفيش عليها أي علم (hidden · merged_into · retired · draft).
مقاييس الاقتباس بتفرّق العربي السليم من الحروف المقطّعة: متوسط طول الكلمة العربية،
نسبة الكلمات ذات الحرف الواحد، وعلامة الاستبدال المكسور «حُ».
"""
import argparse
import collections
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = re.compile(r"[\u0621-\u064A]")
FLAGS = ("hidden", "merged_into", "retired", "draft")


def code_of(card):
    m = re.search(r"كود\s*0*(\d{1,3})\b", str(card.get("source_ref") or ""))
    return m.group(1) if m else None


def metrics(text):
    toks = [x for x in re.split(r"\s+", text) if x.strip()]
    ar = [x for x in toks if AR.search(x)]
    if not ar:
        return None
    letters = sum(len(AR.findall(x)) for x in ar)
    single = sum(1 for x in ar if len(AR.findall(x)) == 1)
    return {
        "tokens": len(ar),
        "avg_len": round(letters / len(ar), 2),
        "single_ratio": round(single / len(ar), 2),
        "broken_mapping": text.count("حُ"),
        "presentation_forms": len(re.findall(r"[\uFB50-\uFEFF]", text)),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("codes", nargs="+")
    ap.add_argument("--quotes", action="store_true")
    a = ap.parse_args()
    want = {str(c).lstrip("0") or "0" for c in a.codes}

    cards = []
    for f in sorted(glob.glob(os.path.join(ROOT, "content/encyclopedia/*/*/cards.json"))):
        for c in json.load(open(f, encoding="utf-8")).get("cards") or []:
            c["_file"] = os.path.relpath(f, ROOT)
            cards.append(c)
    print("ملفات البطاقات: %d · بطاقات: %d" % (len(glob.glob(os.path.join(ROOT, "content/encyclopedia/*/*/cards.json"))), len(cards)))

    for code in sorted(want, key=int):
        hits = [c for c in cards if code_of(c) == code]
        live = [c for c in hits if not any(c.get(k) for k in FLAGS)]
        quoted = [c for c in live if c.get("quote")]
        where = collections.Counter(c["_file"].split("/")[2] + "/" + c["_file"].split("/")[3] for c in hits)
        print("")
        print("كود %s: %d بطاقة · حيّة %d · معلّمة %d · عليها اقتباس %d"
              % (code.zfill(2), len(hits), len(live), len(hits) - len(live), len(quoted)))
        if where:
            print("  التوزيع: " + " · ".join("%s %d" % (k, v) for k, v in sorted(where.items())))
        if a.quotes and quoted:
            ms = [metrics(str(c.get("quote"))) for c in quoted]
            ms = [m for m in ms if m]
            if ms:
                print("  مقاييس الاقتباسات: متوسط طول الكلمة %.2f · كلمات بحرف واحد %.2f · «حُ» %d · أشكال عرض %d"
                      % (sum(m["avg_len"] for m in ms) / len(ms),
                         sum(m["single_ratio"] for m in ms) / len(ms),
                         sum(m["broken_mapping"] for m in ms),
                         sum(m["presentation_forms"] for m in ms)))
            for c in quoted[:12]:
                print("   %s | %s" % (c.get("unit_id"), str(c.get("quote"))[:90].replace("\n", " ")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
