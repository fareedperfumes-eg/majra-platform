#!/usr/bin/env python3
"""تسمية الباب في استشهادات 246 و158 — حسابيًا من الفهرس، مش من الذاكرة.

القاعدة (قرار الوالد ٨ ديسمبر ٢٠٢٦): اسم الباب من الفهرس المقيس، والتعيين حسابي من
(كود · صفحة) ⇒ باب. لو الصفحة وقعت في أكتر من باب أو في صفر باب: **متخترش** — البطاقة
بتتسجل في صنف مسمّى وتتطبع في التقرير.
"""
import csv, json, re, sys

CSV = "docs/page-offsets.csv"


def AR(s):
    return re.sub("[٠-٩]", lambda d: str(ord(d.group()) - 0x0660), s or "")


def printed_range(chapter):
    """«4 Water safety plans · ص 45–78 = PDF 73–106» ⇒ (45, 78)"""
    m = re.search(r"ص\s*(\d+)\s*[–—-]\s*(\d+)", AR(chapter))
    if not m:
        return None
    return int(m.group(1)), int(m.group(2))


rows = list(csv.DictReader(open(CSV, encoding="utf-8-sig")))

TARGETS = {
    "246": ("content/encyclopedia/v9/ch08/cards.json", "الباب"),
    "158": ("content/encyclopedia/v2/ch16/cards.json", "الفصل"),
}

for code, (path, label_word) in TARGETS.items():
    chapters = []
    for r in rows:
        if r["code"].strip() != code:
            continue
        rng = printed_range(r["chapter"])
        if not rng:
            continue
        head = AR(r["chapter"]).split("·")[0].strip()
        if head.startswith(label_word):
            name = head
        else:
            m = re.match(r"^(\d+)\s*(.*)$", head)
            name = f"{label_word} {m.group(1)} — {m.group(2)}".strip(" —") if m else f"{label_word} {head}"
        chapters.append((rng[0], rng[1], name))
    raw = open(path, encoding="utf-8").read()
    cards = json.loads(raw)["cards"]
    changes, ambiguous, none_cover = {}, [], []
    for c in cards:
        ref = AR(c.get("source_ref", ""))
        if f"كود {code}" not in ref:
            continue
        if label_word in ref:  # مسمّى بالفعل
            continue
        m2 = re.search(r"ص\s*(\d+)\s*-\s*(\d+)", ref)
        m1 = re.search(r"ص\s*(\d+)", ref)
        page = int(m2.group(2)) if m2 else (int(m1.group(1)) if m1 else None)
        if page is None:
            none_cover.append(c["unit_id"])
            continue
        hit = [lab for a, b, lab in chapters if a <= page <= b]
        if len(hit) == 1:
            changes[c["source_ref"]] = f"{c['source_ref']} · {hit[0]}"
        elif len(hit) > 1:
            ambiguous.append((c["unit_id"], page, hit))
        else:
            none_cover.append(c["unit_id"])

    for old, new in changes.items():
        raw = raw.replace(f'"source_ref": "{old}"', f'"source_ref": "{new}"')
    open(path, "w", encoding="utf-8").write(raw)
    print(f"كود {code}: {len(cards)} بطاقة · اتسمّى {len(changes)} استشهاد مختلف · "
          f"باب مش واحد {len(ambiguous)} · صفر باب {len(none_cover)}")
    for u, p, hit in ambiguous[:5]:
        print(f"   مش واحد: {u} ص{p} → {hit}")
    if none_cover[:5]:
        print(f"   صفر باب: {none_cover[:5]}")
