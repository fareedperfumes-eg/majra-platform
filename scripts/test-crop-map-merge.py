#!/usr/bin/env python3
"""اختبار أداة crop_map: أي كتابة لازم تكون تراكمية — صفر مفتاح ضايع، صفر صف ضايع، صفر حقل ضايع.

بيشتغل على نسخة في /tmp، مش على الملف الحقيقي.
    python3 scripts/test-crop-map-merge.py
"""
import json, os, shutil, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import co_lib  # noqa: E402


def stats(path):
    cm = json.load(open(path, encoding="utf-8"))
    return {
        "keys": len(cm),
        "rows": sum(len(v) for v in cm.values()),
        "printed": sum(1 for v in cm.values() for r in v if "printed" in r),
        "fields": sum(len(r) for v in cm.values() for r in v),
    }


def main():
    lab = tempfile.mkdtemp(prefix="cmlab-")
    os.makedirs(os.path.join(lab, "scripts"))
    os.makedirs(os.path.join(lab, "content", "series", "co-s1"))
    src = os.path.join(REPO, "scripts", "crop_map.json")
    dst = os.path.join(lab, "scripts", "crop_map.json")
    shutil.copy(src, dst)
    co_lib.ROOT = lab
    co_lib.SERIES = "co-s1"
    co_lib.CROPS = os.path.join(lab, "crops")
    os.makedirs(co_lib.CROPS, exist_ok=True)

    before = stats(dst)
    cm = json.load(open(dst, encoding="utf-8"))
    with_printed = [k for k, v in cm.items() if any("printed" in r for r in v)]

    # ١) إعادة كتابة حلقة موجودة (صفوف مولّدة من numbers، بلا printed)
    checked = []
    for eid in with_printed[:3] + [k for k in cm if k.startswith("dr-s1")][:2]:
        n = eid.split("-")[-1]
        found = None
        for series_dir in os.listdir(os.path.join(REPO, "content", "series")):
            p = os.path.join(REPO, "content", "series", series_dir, n + ".json")
            if os.path.exists(p):
                ep = json.load(open(p, encoding="utf-8"))
                if ep.get("id") == eid:
                    found = ep
                    break
        if found:
            co_lib.write_episode(found)
            checked.append(eid)

    # ٢) حلقة جديدة تمامًا
    co_lib.write_episode({"id": "co-s1-e99", "n": 99, "numbers": [
        {"v": "\u206612\u2069", "crop": "/x.png", "printed_page": 5, "source_id": "SRC/1"}]})

    after = stats(dst)
    lost = {k: before[k] - after[k] for k in before if after[k] < before[k]}
    print("قبل:", before)
    print("بعد:", after)
    print("حلقات اتكتبت:", ", ".join(checked) or "—")
    if lost:
        print("✗ خسارة:", lost)
        sys.exit(1)
    if "co-s1-e99" not in json.load(open(dst, encoding="utf-8")):
        print("✗ الحلقة الجديدة ما اتضافتش")
        sys.exit(1)
    print("✓ صفر مفتاح ضايع · صفر صف ضايع · صفر حقل ضايع · الحلقة الجديدة اتضافت")


if __name__ == "__main__":
    main()
