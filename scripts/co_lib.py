"""co-s1 (سلسلة 18) — مساعدات تأليف الحلقات.

الشكل المعتمد هو اللي المستودع بيقراه فعلاً (scripts/build-series.mjs → flatBlocks):
  {"t":"p","ar":"..."} · {"t":"h","ar":"..."} · {"t":"ul","items":[{"ar":"..."}]}
  {"t":"formula","lines":[...],"note":"..."} · {"t":"callout","kind":"...","title":"...","ar":"..."}
الأرقام في numbers[] بتتلف بعازل LTR، وكل صف ليه صفحة مطبوعة وكروب على القرص.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERIES = "co-s1"
CROPS = "/downloads/page-crops/co-s1"

L, R = "\u2066", "\u2069"


def iso(v):
    """عازل LTR حوالين الرقم — قاعدة ٦ في الدليل."""
    return L + str(v) + R


def h(t):
    return {"t": "h", "ar": t, "en": ""}


def p(t):
    return {"t": "p", "ar": t, "en": ""}


def ul(items):
    return {"t": "ul", "items": [{"ar": i, "en": ""} for i in items]}


def fx(lines, note=""):
    return {"t": "formula", "lines": lines, "note": note}


def co(title, body, kind="note"):
    return {"t": "callout", "kind": kind, "title": title, "ar": body, "en": ""}


def num(v, what, src, crop, source_id, crop_kind="page"):
    """صف رقم: v ملفوف بعازل LTR، والصفحة المطبوعة جزء من src."""
    return {
        "v": iso(v),
        "what": what,
        "src": src,
        "crop": crop,
        "crop_kind": crop_kind,
        "source_id": source_id,
    }


def crop_path(source_id, printed, tag="full"):
    """مسار الكروب المعتمد: /downloads/page-crops/co-s1/<SRC>-p<printed>-<tag>.png"""
    short = source_id.replace("SRC/", "")
    return os.path.join(CROPS, "%s-p%s-%s.png" % (short, printed, tag))


def write_episode(ep, crops=None):
    """يكتب الحلقة في content/series/co-s1/e<n>.json ويحدّث scripts/crop_map.json.

    crops: قائمة صفوف crop_map لهذه الحلقة (بتتولد تلقائيًا من numbers لو مش موجودة).
    """
    d = os.path.join(ROOT, "content", "series", SERIES)
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, "e%d.json" % ep["n"])
    with open(path, "w", encoding="utf-8") as f:
        json.dump(ep, f, ensure_ascii=False, indent=1)
        f.write("\n")

    if crops is None:
        crops = []
        for row in ep.get("numbers", []):
            if not row.get("crop"):
                continue
            crops.append({
                "page": row.get("printed_page", ""),
                "v": row["v"].strip("\u2066\u2069"),
                "crop": row["crop"],
                "crop_kind": row.get("crop_kind", "page"),
                "source_id": row.get("source_id", ""),
            })
    if crops:
        cmap_path = os.path.join(ROOT, "scripts", "crop_map.json")
        cmap = json.load(open(cmap_path, encoding="utf-8"))
        cmap[ep["id"]] = crops
        with open(cmap_path, "w", encoding="utf-8") as f:
            json.dump(cmap, f, ensure_ascii=False, indent=1)
            f.write("\n")
    return path


def check_episode(ep):
    """فحص سريع محلي قبل البناء: العوازل، الشرطات، الأرقام الغربية، طول المشاهد."""
    problems = []
    total = sum(s.get("dur", 0) for s in ep.get("script", {}).get("scenes", []))
    if total != ep["minutes"] * 60:
        problems.append("مجموع المشاهد %d ثانية مش %d" % (total, ep["minutes"] * 60))
    for row in ep.get("numbers", []):
        v = row["v"]
        if not (v.startswith("\u2066") and v.endswith("\u2069")):
            problems.append("صف بلا عازل LTR: " + v)
        if not row.get("crop"):
            problems.append("صف بلا كروب: " + v)
        if not row.get("src") or "الفصل" not in row["src"]:
            problems.append("صف بلا مرجع فصل: " + v)
        if not os.path.exists(row["crop"]):
            problems.append("الكروب مش على القرص: " + row["crop"])
    for b in ep.get("transcript", []):
        texts = [b.get("ar", "")] + [i.get("ar", "") for i in b.get("items", [])]
        for t in texts:
            if "**" in t:
                problems.append("نجمتان في النص: " + t[:40])
            if "<" in t or ">" in t:
                problems.append("رمز مقارنة في النص: " + t[:40])
            for ch in t:
                if ch in "٠١٢٣٤٥٦٧٨٩":
                    # الأرقام العربية-الهندية مسموحة في الڤو (كلام منطوق) بس، مش في نص القراءة
                    problems.append("رقم عربي-هندي في نص: " + t[:40])
                    break
    return problems


def ratios():
    return None
