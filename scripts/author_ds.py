"""كاتب حلقات ds-s1 (سلسلة ٠٧) + فحص محلي."""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ds_e12
import ds_e345
import ds_e678
import ds_e91011
import ds_e1215

OUT = HERE.parent / "content" / "series" / "ds-s1"
EPS = [(ds_e12.ep1, ds_e12.nums1), (ds_e12.ep2, ds_e12.nums2),
       (ds_e345.ep3, ds_e345.nums3), (ds_e345.ep4, ds_e345.nums4), (ds_e345.ep5, ds_e345.nums5),
       (ds_e678.ep6, ds_e678.nums6), (ds_e678.ep7, ds_e678.nums7), (ds_e678.ep8, ds_e678.nums8),
       (ds_e91011.ep9, ds_e91011.nums9), (ds_e91011.ep10, ds_e91011.nums10), (ds_e91011.ep11, ds_e91011.nums11),
       (ds_e1215.ep12, ds_e1215.nums12), (ds_e1215.ep13, ds_e1215.nums13),
       (ds_e1215.ep14, ds_e1215.nums14), (ds_e1215.ep15, ds_e1215.nums15)]


def check(ep, rows):
    known = set()
    for row in rows:
        known.update(re.findall(r"\d+(?:\.\d+)?", row["v"]))
    texts = []
    for b in ep["transcript"]:
        if b.get("ar"):
            texts.append(b["ar"])
        for it in b.get("items", []):
            texts.append(it["ar"])
    texts += [ep["title"]["ar"], ep["idea"]["ar"]]
    for sc in ep["script"]["scenes"]:
        texts += [sc["vo"], sc["screen"]]
    for qq in ep["quiz"]:
        texts.append(qq["q"])
        texts.extend(qq["options"])
        texts.append(qq["why"])
    stray = set()
    for t in texts:
        t2 = re.sub(r"(الوحدة|الفصل|السلسلة|الحلقة|المستوى|الجزء)\s*[\d٠-٩]+", " ", t)
        t2 = re.sub(r"\b\d{2}-\d{2}\b", " ", t2)
        for d in re.findall(r"\d+(?:\.\d+)?", t2):
            if d not in known:
                stray.add((d, t[:70]))
    assert not stray, f"{ep['id']}: أرقام بلا صف: {stray}"
    total = sum(x["dur"] for x in ep["script"]["scenes"])
    assert total == ep["minutes"] * 60, f"{ep['id']}: مشاهد {total}"
    for sc in ep["script"]["scenes"]:
        assert len(sc["vo"].split()) >= 20, f"{ep['id']}: تعليق مشهد {sc['n']} قصير"
    terms = next(b for b in ep["transcript"] if b["t"] == "ul")["items"]
    latin = sum(1 for t in terms if re.search(r"\([A-Za-z]", t["ar"]))
    assert latin >= 3, f"{ep['id']}: مصطلحات إنجليزية {latin}"
    print(f"ok {ep['id']} · أرقام {len(rows)} · مشاهد {len(ep['script']['scenes'])} · ثواني {total}")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "series.json").write_text(json.dumps(ds_e12.series, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for ep, rows in EPS:
        check(ep, rows)
        (OUT / f"e{ep['n']}.json").write_text(json.dumps(ep, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", len(EPS), "episodes")


if __name__ == "__main__":
    main()
