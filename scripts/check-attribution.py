#!/usr/bin/env python3
"""بوابة الإسناد: كل كود مستخدم في فصل له سطر إسناد في docs/attribution.md وترخيص في المانيفست.

الاستخدام: python3 scripts/check-attribution.py v8/ch04
يخرج بصفر ويطبع RESULT: OK، أو بغير صفر ويطبع RESULT: FAIL.
"""
import csv
import json
import os
import re
import sys

root = os.getcwd()
target = sys.argv[1] if len(sys.argv) > 1 else "v8/ch04"
vol, ch = target.split("/")
fails = []


def ok(n, msg):
    print(f"OK   {n}. {msg}")


def bad(n, msg):
    print(f"FAIL {n}. {msg}")
    fails.append(n)


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))


man = read_csv(os.path.join(root, "docs/source-manifest.csv"))
# بالاسم مش بالرقم: المانيفست زاد فيه title وlicense_evidence.
_hdr = [c.strip() for c in man[0]]
_at = lambda n: _hdr.index(n)
_i_code, _i_title, _i_lic = _at("code"), _at("title"), _at("license")
lic = {r[_i_code].strip(): r[_i_lic].strip() for r in man[1:] if r and r[_i_code].strip()}
title = {r[_i_code].strip(): r[_i_title].strip() for r in man[1:] if r and r[_i_code].strip()}

cards = json.load(open(os.path.join(root, "content/encyclopedia", vol, ch, "cards.json"), encoding="utf-8"))
codes = sorted({m.group(1) for c in cards["cards"] for m in re.finditer(r"كود\s+(\d+)", c["source_ref"])})

attr_path = os.path.join(root, "docs/attribution.md")
if not os.path.exists(attr_path):
    bad(1, "docs/attribution.md غير موجود")
    lines = []
else:
    lines = open(attr_path, encoding="utf-8").read().splitlines()
    ok(1, "docs/attribution.md موجود")

credited = {}
for line in lines:
    if not line.strip().startswith("|"):
        continue
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    if len(cells) >= 3 and cells[0].isdigit():
        credited[cells[0]] = cells

missing = [c for c in codes if c not in credited]
bad(2, "أكواد بلا سطر إسناد: " + " · ".join(missing)) if missing else ok(2, f"كل كود مستخدم ({len(codes)}) له سطر إسناد: " + " · ".join(codes))

nolic = [c for c in codes if not lic.get(c)]
bad(3, "أكواد بلا ترخيص في المانيفست: " + " · ".join(nolic)) if nolic else ok(3, "لكل كود ترخيص مسجّل")

mismatch = [c for c in codes if c in credited and lic.get(c) and lic[c].split("(")[0].strip() not in credited[c][2]]
bad(4, "ترخيص الإسناد لا يطابق المانيفست: " + " · ".join(mismatch)) if mismatch else ok(4, "ترخيص كل سطر إسناد يطابق المانيفست")

needs_credit = [c for c in codes if "إسناد" in (lic.get(c) or "") or "cc by" in (lic.get(c) or "").lower()]
weak = [c for c in needs_credit if "إسناد" not in credited.get(c, ["", "", "", ""])[2] + " " + credited.get(c, ["", "", "", ""])[3]]
bad(5, "ترخيص يوجب إسناداً بلا نص إسناد: " + " · ".join(weak)) if weak else ok(5, f"كل ترخيص يوجب إسناداً له نص إسناد ({len(needs_credit)} كود)")

arr = [c for c in codes if "all-rights" in (lic.get(c) or "") and "استشهاد" not in credited.get(c, ["", "", "", ""])[3]]
bad(6, "ترخيص محفوظ الحقوق بلا قيد «استشهاد فقط»: " + " · ".join(arr)) if arr else ok(6, "كل ترخيص محفوظ الحقوق مقيّد بالاستشهاد فقط")

unknown = [c for c in credited if c not in title]
bad(7, "سطر إسناد لكود غير موجود في المانيفست: " + " · ".join(unknown)) if unknown else ok(7, "كل سطر إسناد يشير إلى كود في المانيفست")

# ٨. تغطية المانيفست كله — WARN مش FAIL: الأكواد القديمة غير المستخدمة (~٢٩٠) مش خطأ،
# لكن صف بلا سطر إسناد لازم يبان. الفشل على مستوى البطاقة هو البند ٢.
warn_all = sorted([c for c in title if c not in credited], key=lambda x: (len(x), x))
if warn_all:
    head = " · ".join(warn_all[:15]) + (" …" if len(warn_all) > 15 else "")
    print(f"WARN 8. صفوف مانيفست بلا سطر إسناد ({len(warn_all)} من {len(title)}): {head}")
else:
    ok(8, f"كل صف في المانيفست ({len(title)}) له سطر إسناد")

print("")
if fails:
    print(f"RESULT: FAIL ({len(fails)}) — {', '.join(str(x) for x in fails)}")
    sys.exit(1)
print("RESULT: OK")
