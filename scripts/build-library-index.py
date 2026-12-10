#!/usr/bin/env python3
"""يبني سجل المكتبة الواحد docs/library-index.csv + عدّ كل شريحة في src/data/library-counts.json.

الشرائح معرّفة صريحة، وكل رقم مطبوع على صفحات المكتبة بيتحسب من الشريحة دي:
  volume     — مجلدات المنصة (src/data/volumes.ts)
  reference  — موادنا اللي بنستشهد بيها، بلا أي مصدر خارجي (content/references.json)
  shelf      — العناوين اللي على الرفوف (src/data/shelf-static.json)
"""
import csv
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOREIGN_HOST = "prof-eng.net"


def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f:
        return f.read()


def volume_objects(src):
    i = src.find("export const volumes")
    body = src[i:]
    out = []
    depth = 0
    start = None
    for k, ch in enumerate(body):
        if ch == "{":
            if depth == 0:
                start = k
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and start is not None:
                out.append(body[start:k + 1])
                start = None
    return out


def field(block, name):
    m = re.search(r'\b' + name + r':\s*"([^"]*)"', block)
    return m.group(1) if m else ""


def num(block, name):
    m = re.search(r'\b' + name + r':\s*(\d+)', block)
    return m.group(1) if m else ""


rows = []

for block in volume_objects(read("src/data/volumes.ts")):
    vid = field(block, "id")
    if not vid:
        continue
    title = ""
    tm = re.search(r'title:\s*\{\s*ar:\s*"([^"]*)"', block)
    if tm:
        title = tm.group(1)
    rows.append({
        "slice": "volume",
        "id": vid,
        "title": title,
        "pages": num(block, "pages"),
        "section": field(block, "track"),
        "status": field(block, "status"),
    })

refs = json.loads(read("content/references.json"))["items"]
for i, r in enumerate(refs):
    if FOREIGN_HOST in (r.get("src") or ""):
        continue
    rows.append({
        "slice": "reference",
        "id": "ref-%d" % (i + 1),
        "title": r.get("t") or "",
        "pages": "" if r.get("p") is None else str(r.get("p")),
        "section": r.get("sp") or "",
        "status": r.get("ty") or "",
    })

shelf = json.loads(read("src/data/shelf-static.json"))
for it in shelf.get("items", []):
    rows.append({
        "slice": "shelf",
        "id": "shelf-%s" % (it.get("i")),
        "title": it.get("t") or "",
        "pages": "" if it.get("p") is None else str(it.get("p")),
        "section": it.get("sh") or "",
        "status": it.get("ty") or "",
    })

cols = ["slice", "id", "title", "pages", "section", "status"]
out = os.path.join(ROOT, "docs/library-index.csv")
with open(out, "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=cols, lineterminator="\n")
    w.writeheader()
    for r in rows:
        w.writerow(r)

counts = {}
for r in rows:
    counts[r["slice"]] = counts.get(r["slice"], 0) + 1

counts_path = os.path.join(ROOT, "src/data/library-counts.json")
with open(counts_path, "w", encoding="utf-8") as f:
    json.dump({"volumes": counts.get("volume", 0),
               "references": counts.get("reference", 0),
               "shelf": counts.get("shelf", 0)}, f, ensure_ascii=False)
    f.write("\n")

print("library-index: %d صف · volumes %d · references %d · shelf %d"
      % (len(rows), counts.get("volume", 0), counts.get("reference", 0), counts.get("shelf", 0)))
