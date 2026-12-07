"""كاتب حلقات hs-s1 (سلسلة ١٤) + فحص محلي."""
import importlib, json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from rtl import flow  # noqa: F401 — قاعدة الأسهم في scripts/rtl.py

MODULES = ["ps_s0_1","ps_s0_2","ps_s0_3","ps_s0_4","ps_s0_5","ps_s0_6","ps_s0_7","ps_s0_8","ps_s0_9","ps_s0_10","ps_s0_11","ps_s0_12","ps_s0_13"]
OUT = HERE.parent / "content" / "series" / "fd-s1"
SLUG = "fd-s1"
UNIT_LINK = {}


def load():
    eps = []
    series = None
    for m in MODULES:
        mod = importlib.import_module(m)
        series = series or getattr(mod, "series", None)
        for name in sorted(d for d in dir(mod) if re.fullmatch(r"ep\d+", d)):
            k = name[2:]
            rows = getattr(mod, "nums" + k, None)
            if rows is None:
                rows = getattr(mod, "rules" + k, [])
            eps.append((getattr(mod, name), rows))
    eps.sort(key=lambda x: x[0]["n"])
    return series, eps


def toks(s):
    """أرقام بإشارتها: U+2212 و«-» الاتنين سالب، والفاصلة العربية بتتشال."""
    s = (s.replace(",", "").replace("\u066c", "")
          .replace("\u2212", "-").replace("\u2013", "-").replace("\u2014", "-"))
    out = []
    for m in re.finditer(r"(-)?\s?(\d+(?:\.\d+)?)", s):
        v = float(m.group(2))
        out.append(-v if m.group(1) else v)
    return out


def prose(ep):
    out = []
    for b in ep["transcript"]:
        if b.get("ar"):
            out.append(("نص", b["ar"]))
        for it in b.get("items", []):
            out.append(("مصطلح", it.get("ar", "")))
    for sc in ep["script"]["scenes"]:
        out.append(("تعليق", sc["vo"]))
        out.append(("شاشة", sc.get("screen", "")))
    for q in ep["quiz"]:
        out.append(("سؤال", q["q"]))
        out += [("اختيار", o) for o in q["options"]]
        out.append(("تفسير", q["why"]))
    return out


def check(ep, rows):
    known = set()
    for r in rows:
        known.update(toks(r.get("v", "")))
    known = {round(x, 6) for x in known}
    stray = set()
    for where, t in prose(ep):
        t = re.sub(r"(الوحدة|الفصل|السلسلة|الحلقة|المستوى|الجزء)\s*\S+", " ", t)
        t = re.sub(r"→\s*0", " ", t)
        t = re.sub(r"\b\d{2}-\d{2}\b", " ", t)
        for d in toks(t):
            if round(d, 6) not in known:
                stray.add((d, t[:70]))
    assert not stray, f"{ep['id']}: أرقام بلا صف: {stray}"
    for r in rows:
        if "rule" in r:
            ok_page = re.search(r"ص\s*[\d\u0660-\u0669]", r["src"]) or re.search(r"شريحة\s*[\d\u0660-\u0669]", r["src"])
            ok_place = re.search(r"(الفصل|الباب|ملف|§)", r["src"])
            assert r.get("src") and ok_page and ok_place, f"{ep['id']}: قاعدة بلا صفحة أو شريحة"
        else:
            assert r.get("src") and re.search(r"(الفصل|شريحة|§)", r["src"]) and len(r["src"]) > 25, f"{ep['id']}: مرجع رقم ناقص"
            assert r["v"].startswith("\u2066") and r["v"].endswith("\u2069"), f"{ep['id']}: خانة قيمة من غير عزل LTR: {r['v']}"
        for fld in ("src", "v", "what", "rule"):
            assert not re.search(r"[\u0660-\u0669]", r.get(fld) or ""), f"{ep['id']}: رقم هندي في عمود {fld}: {r.get(fld)}"
    total = sum(x["dur"] for x in ep["script"]["scenes"])
    assert total == ep["minutes"] * 60, f"{ep['id']}: مشاهد {total}"
    for sc in ep["script"]["scenes"]:
        assert len(sc["vo"].split()) >= 20, f"{ep['id']}: تعليق مشهد {sc['n']} قصير"
    for qq in ep["quiz"]:
        assert isinstance(qq["a"], int) and 0 <= qq["a"] < len(qq["options"]), f"{ep['id']}: إجابة مش على اختيار"
    terms = next(b for b in ep["transcript"] if b["t"] == "ul")["items"]
    latin = sum(1 for t in terms if re.search(r"\([A-Za-z]", t["ar"]))
    assert latin >= 3, f"{ep['id']}: مصطلحات إنجليزية {latin}"
    print(f"ok {ep['id']} · صفوف {len(rows)} · مشاهد {len(ep['script']['scenes'])} · ثواني {total}")
    for r in rows:
        if "v" in r:
            print("   قيمة:", r["v"].replace("\u2066", "").replace("\u2069", ""))


SIGNED = re.compile(r"\u2212[0-9\u0660-\u0669]+(?:[./][0-9\u0660-\u0669]+)?")


def iso_signed(ep):
    """كل رقم سالب في نص بيتعرض لازم يتعزل LTR، وإلا الإشارة بتقف يمين الرقم."""
    def f(x):
        return SIGNED.sub(lambda m: "\u2066" + m.group(0) + "\u2069", x)

    for b in ep["transcript"]:
        if b.get("ar"):
            b["ar"] = f(b["ar"])
        for it in b.get("items", []):
            if it.get("ar"):
                it["ar"] = f(it["ar"])
    for sc in ep["script"]["scenes"]:
        sc["vo"] = f(sc["vo"])
    for q in ep["quiz"]:
        q["q"] = f(q["q"])
        q["options"] = [f(o) for o in q["options"]]
        if q.get("why"):
            q["why"] = f(q["why"])


SECTION = re.compile(r"§\s*(\d+(?:\.\d+)*)")


def iso_section(ep):
    """§ حرف محايد: جوه سطر عربي بيتقذف شمال الرقم. نعزل المرجع كله LTR."""
    def f(x):
        return SECTION.sub(lambda m: "\u2066§" + m.group(1) + "\u2069", x)

    def deep(o):
        if isinstance(o, str):
            return f(o)
        if isinstance(o, list):
            return [deep(v) for v in o]
        if isinstance(o, dict):
            return {k: deep(v) for k, v in o.items()}
        return o

    out = deep(ep)
    ep.clear()
    ep.update(out)

CROPMAP = HERE / "crop_map.json"


def attach_crops(ep):
    """إثبات داخلي: كل صف رقم ليه صفحة مطبوعة بياخد مسار كروب الصفحة (مش بينشر للموقع)."""
    if not CROPMAP.exists():
        return
    table = json.loads(CROPMAP.read_text(encoding="utf-8")).get(ep["id"], [])
    for row in ep.get("numbers") or []:
        m = re.search(r"ص\s*(\d+)", row.get("src") or "")
        if not m:
            continue
        val = re.sub(r"[\u2066-\u2069]", "", row.get("v") or "")
        for rec in table:
            if rec["page"] == int(m.group(1)) and rec["v"] == val:
                row["crop"] = rec["crop"]
                row["crop_kind"] = rec.get("crop_kind", "region")
                break


def main():
    series, eps = load()
    for i, (ep, rows) in enumerate(eps):
        prev = eps[i - 1][0] if i > 0 else None
        nxt = eps[i + 1][0] if i + 1 < len(eps) else None
        ep["comes_from"] = None if prev is None else {"series": SLUG, "ep": prev["n"], "title": prev["title"]["ar"]}
        ep["leads_to"] = None if nxt is None else {"series": SLUG, "ep": nxt["n"], "title": nxt["title"]["ar"]}
    # ربط حلقتين لنفس الوحدة ببعض (الحلقة الأولى والتانية لوحدة 14-03)
    by_n = {ep["n"]: ep for ep, _ in eps}
    for eid, other in UNIT_LINK.items():
        ep = next(e for e, _ in eps if e["id"] == eid)
        o = by_n[other]
        ref = {"series": SLUG, "ep": o["n"], "title": o["title"]["ar"]}
        if other < ep["n"]:
            ep["comes_from"] = ref
        else:
            ep["leads_to"] = ref
    for ep, _ in eps:
        iso_signed(ep)
        iso_section(ep)
        attach_crops(ep)
    OUT.mkdir(parents=True, exist_ok=True)
    if series:
        (OUT / "series.json").write_text(json.dumps(series, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for ep, rows in eps:
        check(ep, rows)
        (OUT / f"e{ep['n']}.json").write_text(json.dumps(ep, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", len(eps), "episodes")


if __name__ == "__main__":
    main()
