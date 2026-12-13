#!/usr/bin/env python3
"""قياس مستقل: إسناد كل بطاقة في الموسوعة — مقتبس بصفحة مطبوعة، ولا مكتوب عندنا.

مستقل عن حقل derivation وعن علامة «إحالة داخلية» في المنصة: بيقرا source_ref ويصنّف
من محتواه. الطريقة قابلة لإعادة الحساب على أي شجرة.

    python3 docs/measure-source-refs.py [--root .]
"""
import json, glob, re, collections, argparse, os

# صفحة مطبوعة: «ص 30» · «ص II-2-1» · «p.299» · «630-4.34»
PAGE = re.compile(r"(?:ص\s*[0-9٠-٩]|ص\s*[IVXivx]|ص\s*[A-Z]-|\bp\.\s*[0-9]|\bpp\.\s*[0-9]|\bpage\s*[0-9]|[0-9]+-[0-9]+\.[0-9]+|[0-9]+\s*ص)")

def kind(sr):
    s = str(sr or "").strip()
    if not s: return "none"
    if s.startswith("إحالة داخلية"): return "internal"   # إحالة البطاقة على نفسها = مفيش مصدر خارجي
    if s.startswith("مش ادعاء") or s.startswith("مفهوم"): return "noclaim"
    if s.startswith("فجوة"): return "gap"
    if s.startswith("قياس داخلي"): return "measure"
    if "بلا إسناد" in s or s == "بلا مصدر" or s.startswith("إرشاد"): return "authored"
    if PAGE.search(s): return "page"
    if re.match(r"^(?:كود|الوثيقة|دليل|تقرير)\b", s): return "doc_nopage"
    return "unknown"

ap = argparse.ArgumentParser(); ap.add_argument("--root", default="."); a = ap.parse_args()
vols = collections.defaultdict(collections.Counter)
for f in sorted(glob.glob(os.path.join(a.root, "content/encyclopedia/v*/*/cards.json"))):
    v = f.split("/")[-3]
    for c in json.load(open(f, encoding="utf-8"))["cards"]:
        vols[v][kind(c.get("source_ref"))] += 1
cols = ["page", "doc_nopage", "internal", "authored", "noclaim", "gap", "measure", "none", "unknown"]
tot = collections.Counter()
print("| vol | cards | " + " | ".join(cols) + " | page% | internal% |")
for v in sorted(vols, key=lambda x: int(x[1:])):
    c = vols[v]; n = sum(c.values()); tot.update(c)
    print(f"| {v} | {n} | " + " | ".join(str(c[k]) for k in cols) + f" | {100*c['page']/n:.0f}% | {100*c['internal']/n:.0f}% |")
n = sum(tot.values())
print(f"| الكل | {n} | " + " | ".join(str(tot[k]) for k in cols) + f" | {100*tot['page']/n:.0f}% | {100*tot['internal']/n:.0f}%")
