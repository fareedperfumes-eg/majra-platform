#!/usr/bin/env python3
"""قياس مستقل: إسناد كل بطاقة في الموسوعة — مقتبس بصفحة مطبوعة، ولا مكتوب عندنا.

مستقل عن حقل derivation وعن علامة «إحالة داخلية» في المنصة: بيقرا source_ref ويصنّف
من محتواه. الطريقة قابلة لإعادة الحساب على أي شجرة.

    python3 docs/measure-source-refs.py [--root .]
"""
import json, glob, re, collections, argparse, os

# صفحة مطبوعة: «ص 30» · «ص II-2-1» · «p.299» · «630-4.34»
# صيغ الصفحة اللي شفناها في الشجرة فعلًا. كل صيغة جديدة بتتضاف هنا بعد ما تتشوف،
# مش بعد ما تتفوّت: «ص من 1 إلى 15» و«ص DG1.1» اتفوّتوا مرة وحسبوا ناقصين وهما موجودين.
PAGE = re.compile(
    r"(?:"
    r"ص\s*من\s*[0-9٠-٩]+"      # ص من 1 إلى 15
    r"|ص\s*[0-9٠-٩]"            # ص 30
    r"|ص\s*[IVXivx]"            # ص II-2-1 · ص xxiii
    r"|ص\s*[A-Z]-"              # ص A-3
    r"|ص\s*[A-Z]{1,3}[0-9]"     # ص DG1.1
    r"|\bp{1,2}\.\s*[0-9]"      # p.299 · pp.12
    r"|\bpage\s*[0-9]"
    r"|[0-9]+-[0-9]+\.[0-9]+"    # 630-4.34
    r"|[0-9]+\s*ص"
    r")")

def kind(sr):
    """تصنيف من نص source_ref. كل صيغة ظهرت في الشجرة لها سطر هنا — واللي مالهاش
    سطر بيطلع unknown والسكربت بيفشل، عشان صيغة جديدة تبان بدل ما تتحسب غلط."""
    s = str(sr or "").strip()
    if not s: return "none"
    if s.startswith("إحالة داخلية"): return "internal"   # إحالة البطاقة على نفسها = مفيش مصدر خارجي
    if s.startswith("مش ادعاء") or s.startswith("مفهوم"): return "noclaim"
    if s.startswith("فجوة"): return "gap"
    if s.startswith("قياس داخلي"): return "measure"
    if (s.startswith("مؤلَّف") or s.startswith("مؤلف") or s.startswith("إرشاد")
            or "بلا إسناد" in s or s == "بلا مصدر"): return "authored"
    # موضع مسمّى بغير صفحة، ومكتوب على البطاقة: ورقة محطة CSV، أو وثيقة بلا ترقيم مطبوع.
    if "بلا ترقيم" in s or "غير مرقّمة" in s or "غير مرقمة" in s or "ورقة CSV" in s: return "sheet"
    if PAGE.search(s): return "page"
    if re.match(r"^(?:كود|الوثيقة|دليل|تقرير)\b", s): return "doc_nopage"
    return "unknown"

ap = argparse.ArgumentParser(); ap.add_argument("--root", default="."); a = ap.parse_args()
vols = collections.defaultdict(collections.Counter)
for f in sorted(glob.glob(os.path.join(a.root, "content/encyclopedia/v*/*/cards.json"))):
    v = f.split("/")[-3]
    for c in json.load(open(f, encoding="utf-8"))["cards"]:
        vols[v][kind(c.get("source_ref"))] += 1
cols = ["page", "sheet", "doc_nopage", "internal", "authored", "noclaim", "gap", "measure", "none", "unknown"]
tot = collections.Counter()
print("| vol | cards | " + " | ".join(cols) + " | page% | internal% |")
for v in sorted(vols, key=lambda x: int(x[1:])):
    c = vols[v]; n = sum(c.values()); tot.update(c)
    print(f"| {v} | {n} | " + " | ".join(str(c[k]) for k in cols) + f" | {100*c['page']/n:.0f}% | {100*c['internal']/n:.0f}% |")
n = sum(tot.values())
print(f"| الكل | {n} | " + " | ".join(str(tot[k]) for k in cols) + f" | {100*tot['page']/n:.0f}% | {100*tot['internal']/n:.0f}%")
if tot["unknown"]:
    print(f"\nFAIL — {tot['unknown']} بطاقة بصيغة source_ref مش معروفة للفاحص. الصيغ:")
    seen = collections.Counter()
    for f in sorted(glob.glob(os.path.join(a.root, "content/encyclopedia/v*/*/cards.json"))):
        for c in json.load(open(f, encoding="utf-8"))["cards"]:
            if kind(c.get("source_ref")) == "unknown":
                seen[str(c.get("source_ref"))[:60]] += 1
    for t, k in seen.most_common(12): print(f"  {k} | {t}")
    raise SystemExit(1)
