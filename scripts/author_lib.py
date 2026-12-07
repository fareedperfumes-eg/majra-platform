import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANNER = "تأليف من عندنا — بلا مصدر مكتبي"

def h(t): return {"t": "h", "ar": t, "en": ""}
def p(t): return {"t": "p", "ar": t, "en": ""}
def ul(items): return {"t": "ul", "items": [{"ar": i, "en": ""} for i in items]}
def fx(lines, cap): return {"t": "formula", "lines": lines, "cap": {"ar": cap, "en": ""}, "en": ""}
def co(title, body): return {"t": "callout", "title": title, "ar": body, "en": ""}

def chapter(cid, title_ar, title_en, summary, minutes, levels, track="water-science"):
    return {"id": cid, "track": track, "authored": True,
            "title": {"ar": title_ar, "en": title_en},
            "summary": {"ar": summary, "en": ""},
            "minutes": minutes, "levels": levels}

def counts(ch):
    terms = formulas = 0
    for lv in ch["levels"]:
        for b in lv["lesson"]["blocks"]:
            if b["t"] == "ul": terms += len(b["items"])
            if b["t"] == "formula": formulas += len(b["lines"])
    return {"terms": terms, "formulas": formulas, "examples": 1, "levels": 3}

def write(ch):
    cid = ch["id"]
    # 1. content/topics/<id>.json
    path = os.path.join(ROOT, "content", "topics", cid + ".json")
    json.dump(ch, open(path, "w"), ensure_ascii=False, indent=1)
    # 2. legacy topic file
    leg = {"id": cid, "track": ch["track"], "authored": True,
           "title": ch["title"], "summary": ch["summary"], "minutes": ch["minutes"],
           "counts": counts(ch), "levels": []}
    for lv in ch["levels"]:
        leg["levels"].append({"n": lv["n"], "kind": lv["kind"], "goal": lv["goal"],
                              "lesson": {"intro": lv["lesson"]["intro"],
                                         "blocks": lv["lesson"]["blocks"]}})
    jspath = os.path.join(ROOT, "public", "legacy", "data", "topic-%s.js" % cid)
    body = "/* ==========================================================================\n   %s — تأليف من عندنا، بلا مصدر مكتبي. لا يُنسب لأي فصل في المكتبة.\n   ========================================================================== */\n" % cid
    body += '(function () {\n  "use strict";\n  window.TOPIC_CONTENT = window.TOPIC_CONTENT || {};\n\n'
    body += '  window.TOPIC_CONTENT[%s] = ' % json.dumps(cid)
    body += json.dumps(leg, ensure_ascii=False, indent=2)
    body += ';\n})();\n'
    open(jspath, "w").write(body)
    # 3. topics-index.json
    idxp = os.path.join(ROOT, "src", "data", "topics-index.json")
    idx = json.load(open(idxp))
    idx = [x for x in idx if x["id"] != cid]
    idx.append({"id": cid, "track": ch["track"], "ar": ch["title"]["ar"], "en": ch["title"]["en"],
                "summary": ch["summary"]["ar"], "levels": 3, "questions": 0, "authored": True})
    json.dump(idx, open(idxp, "w"), ensure_ascii=False, indent=0)
    # 4. available-topics.js
    ap = os.path.join(ROOT, "public", "legacy", "data", "available-topics.js")
    s = open(ap).read()
    import re
    m = re.search(r'window\.LEGACY_TOPIC_IDS=(\[[^\]]*\])', s)
    ids = json.loads(m.group(1))
    if cid not in ids:
        ids.append(cid)
        s = s[:m.start(1)] + json.dumps(ids, ensure_ascii=False) + s[m.end(1):]
        open(ap, "w").write(s)
    return cid
