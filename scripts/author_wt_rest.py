"""كاتب الحلقات 2 و3 و4 من wt-s1 + فحص محلي لكل حلقة."""
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import wt_e2
import wt_e34
import wt_e567

OUT = HERE.parent / "content" / "series" / "wt-s1"
EPS = [(wt_e2.ep2, wt_e2.nums2), (wt_e34.ep3, wt_e34.nums3), (wt_e34.ep4, wt_e34.nums4),
       (wt_e567.ep5, wt_e567.nums5), (wt_e567.ep6, wt_e567.nums6), (wt_e567.ep7, wt_e567.nums7)]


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
    print(f"ok {ep['id']} · أرقام {len(rows)} · مشاهد {len(ep['script']['scenes'])} · ثواني {total}")


def main():
    for ep, rows in EPS:
        check(ep, rows)
        (OUT / f"e{ep['n']}.json").write_text(json.dumps(ep, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", len(EPS), "episodes")


if __name__ == "__main__":
    main()
