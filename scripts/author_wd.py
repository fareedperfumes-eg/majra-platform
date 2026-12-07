"""كاتب حلقات wd-s1 (سلسلة ١٧) + فحص محلي."""
import importlib
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

MODULES = ["ps17_e1"]
OUT = HERE.parent / "content" / "series" / "wd-s1"


def load():
    eps = []
    series = None
    for m in MODULES:
        mod = importlib.import_module(m)
        series = series or getattr(mod, "series", None)
        for name in sorted(d for d in dir(mod) if re.fullmatch(r"ep\d+", d)):
            k = name[2:]
            eps.append((getattr(mod, name), getattr(mod, "nums" + k)))
    eps.sort(key=lambda x: x[0]["n"])
    return series, eps


def toks(s):
    s = s.replace(",", "").replace("\u066c", "")
    return [float(x) for x in re.findall(r"\d+(?:\.\d+)?", s)]


def check(ep, rows):
    known = set()
    for row in rows:
        known.update(toks(row["v"]))
    known = {round(x, 6) for x in known}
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
        t2 = t2.replace("m3", " ").replace("m2", " ")
        for d in toks(t2):
            if round(d, 6) not in known:
                stray.add((d, t[:70]))
    assert not stray, f"{ep['id']}: أرقام بلا صف: {stray}"
    total = sum(x["dur"] for x in ep["script"]["scenes"])
    assert total == ep["minutes"] * 60, f"{ep['id']}: مشاهد {total}"
    for sc in ep["script"]["scenes"]:
        assert len(sc["vo"].split()) >= 20, f"{ep['id']}: تعليق مشهد {sc['n']} قصير"
    for qq in ep["quiz"]:
        assert isinstance(qq["a"], int) and 0 <= qq["a"] < len(qq["options"]), f"{ep['id']}: إجابة مش على اختيار"
    terms = next(b for b in ep["transcript"] if b["t"] == "ul")["items"]
    latin = sum(1 for t in terms if re.search(r"\([A-Za-z]", t["ar"]))
    assert latin >= 3, f"{ep['id']}: مصطلحات إنجليزية {latin}"
    print(f"ok {ep['id']} · أرقام {len(rows)} · مشاهد {len(ep['script']['scenes'])} · ثواني {total}")


def main():
    series, eps = load()
    OUT.mkdir(parents=True, exist_ok=True)
    if series:
        (OUT / "series.json").write_text(json.dumps(series, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for ep, rows in eps:
        check(ep, rows)
        (OUT / f"e{ep['n']}.json").write_text(json.dumps(ep, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", len(eps), "episodes")


if __name__ == "__main__":
    main()
