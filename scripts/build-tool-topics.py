"""يولّد صفحة موضوع لكل أداة من src/data/tool-topics.json — محتوى من الموجود، بلا اختراع.
الوصف والمستوى والمتطلب من الملف نفسه، ومكان الأداة من وحدات سلسلة ٢١ في المنهج.
ويكتب الـ١٥ في فهرس الموضوعات (topics-index.json)."""
import json, io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
axis = json.load(open(f"{ROOT}/src/data/tool-topics.json", encoding="utf-8"))
cur = io.open(f"{ROOT}/src/data/curriculum.ts", encoding="utf-8").read()
c = json.JSONDecoder().raw_decode(cur[cur.find('{'):])[0]
series21 = next(s for s in c["series"] if str(s["n"]) == "21")

written = []
for t in axis["topics"]:
    unit = t["unit"]
    if unit not in series21["units"]:
        raise SystemExit(f"وحدة مش موجودة بالحرف في سلسلة 21: {unit}")
    idx = series21["units"].index(unit) + 1
    code = f"21-{idx:02d}"
    doc = {
        "id": t["id"],
        "track": axis["track"]["id"],
        "title": {"ar": t["ar"], "en": t["en"]},
        "summary": {"ar": t["summary"]},
        "authored": False,
        "source": {
            "ar": f"المنهج · السلسلة {series21['n']} «{series21['ar']}» · الوحدة {code}: {unit}",
        },
        "levels": [
            {
                "n": 1,
                "kind": "تمهيد",
                "goal": {"ar": t["summary"]},
                "lesson": {
                    "intro": {
                        "ar": f"الأداة دي مكانها في المنهج: السلسلة {series21['n']} «{series21['ar']}»، الوحدة {code} «{unit}». "
                        f"مستوى الدخول: {t['level']} · المتطلب السابق: {t['prereq']}.",
                    },
                    "blocks": [
                        {
                            "t": "callout",
                            "title": "حالة الدرس",
                            "ar": "اللي في الصفحة دي وصف الأداة ومكانها في المنهج ومتطلبها، مأخوذة من بيانات المنهج نفسها. "
                            "الدرس الكامل بالأمثلة والتمارين لسه مش مكتوب، ولما يتكتب هيظهر هنا — مش هنملأ المكان بمحتوى مخترع.",
                        }
                    ],
                },
            }
        ],
    }
    path = f"{ROOT}/content/topics/{t['id']}.json"
    json.dump(doc, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    written.append((t["id"], t["ar"], code))

# فهرس الموضوعات: نضيف الـ١٥ (وما نكررش لو موجودين)
p = f"{ROOT}/src/data/topics-index.json"
topics = json.load(open(p, encoding="utf-8"))
have = {x["id"] for x in topics}
added = 0
for t in axis["topics"]:
    if t["id"] in have:
        continue
    topics.append(
        {
            "id": t["id"],
            "track": axis["track"]["id"],
            "ar": t["ar"],
            "en": t["en"],
            "summary": t["summary"],
            "levels": 1,
            "questions": 0,
        }
    )
    added += 1
json.dump(topics, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

print("صفحات مكتوبة:", len(written))
for w in written:
    print(" -", w[0], "|", w[2], "|", w[1][:40])
print("فهرس الموضوعات:", len(topics), "(زاد", added, ")")
