#!/usr/bin/env python3
"""بوابة crop_map: ترفض أي نسخة جديدة بتقلّل مفاتيح أو صفوف أو حقول.

    python3 scripts/crop-map-guard.py [النسخة-الجديدة] [النسخة-المرجعية]
الافتراضي: scripts/crop_map.json مقابل نسخة HEAD من نفس الملف.
الخروج 1 مع تقرير لو فيه أي خسارة.
"""
import json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)


def stats(obj):
    return {
        "keys": len(obj),
        "rows": sum(len(v) for v in obj.values()),
        "fields": sum(len(r) for v in obj.values() for r in v),
        "printed": sum(1 for v in obj.values() for r in v if "printed" in r),
    }


def main():
    new_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "crop_map.json")
    if len(sys.argv) > 2:
        ref = json.load(open(sys.argv[2], encoding="utf-8"))
    else:
        raw = subprocess.run(["git", "-C", REPO, "show", "HEAD:scripts/crop_map.json"],
                             capture_output=True, text=True).stdout
        ref = json.loads(raw) if raw.strip() else {}
    cur = json.load(open(new_path, encoding="utf-8"))
    a, b = stats(ref), stats(cur)
    lost = {k: a[k] - b[k] for k in a if b[k] < a[k]}
    missing_keys = [k for k in ref if k not in cur]
    print("المرجع:", a)
    print("الجديد:", b)
    if missing_keys:
        print("✗ مفاتيح ضاعت (%d): %s" % (len(missing_keys), ", ".join(missing_keys[:10])))
    if lost:
        print("✗ خسارة:", lost)
    if missing_keys or lost:
        sys.exit(1)
    print("✓ صفر خسارة — الملف يقدر يعدّي")


if __name__ == "__main__":
    main()
