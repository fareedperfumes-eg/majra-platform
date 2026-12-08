#!/usr/bin/env python3
"""قياس النقل الحرفي في بطاقات الموسوعة — عيّنة عشوائية مالهاش علاقة بالمصدر.

الطريقة:
1. إطار العيّنة = كل بطاقة في content/encyclopedia عندها (كود · صفحة) ووثيقتها موجودة على الديسك.
   ده إطار متاح، مش كل الموسوعة — مكتوب في التقرير.
2. العيّنة عشوائية ببذرة ثابتة من الإطار كله (مش من المصادر الممنوعة).
3. لكل بطاقة: الصفحة المطبوعة → صفحة PDF (بالإزاحة المقيسة من page-offsets.csv) → نص الصفحة.
4. أطول نص متطابق (longest common substring) بعد تطبيع عربي.
"""
import csv, glob, json, os, random, re, subprocess, sys

ROOT = "/downloads/majra-platform"
SEED = 20261208
N = 60

def norm_name(f):
    f = os.path.basename(str(f or "").strip()).lower()
    f = re.sub(r"-[0-9a-f]{8,}\.pdf$", ".pdf", f)
    return re.sub(r"[^a-z0-9\u0621-\u064A]", "", f)

AR_TASHKEEL = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]")
def norm_text(s):
    s = AR_TASHKEEL.sub("", str(s or ""))
    s = re.sub("[إأآا]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    s = re.sub(r"[^\u0621-\u064A0-9A-Za-z ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()

# 1) ملفات الديسك
disk = {}
for p in glob.glob("/downloads/*.pdf"):
    disk[norm_name(p)] = p

# 2) صفوف الإزاحة: كود → (ملف، إزاحة، مدى PDF)
rows = list(csv.DictReader(open(os.path.join(ROOT, "docs/page-offsets.csv"), encoding="utf-8-sig")))
def AR(s): return re.sub("[٠-٩]", lambda d: str(ord(d.group()) - 0x0660), s or "")
def rangeOf(ch):
    m = re.search(r"PDF\s*(\d+)\s*[–—-]\s*(\d+)", AR(ch))
    return (int(m.group(1)), int(m.group(2))) if m else None

code_rows = {}
for r in rows:
    code = r["code"].strip()
    off = AR(r["offset"]).strip()
    if not re.fullmatch(r"[+-]?\d+", off):
        continue
    rng = (1, 10 ** 6)
    f = disk.get(norm_name(r["file"]))
    if not f:
        continue
    code_rows.setdefault(code, []).append({"pdf": f, "off": int(off), "rng": rng})

# 3) إطار العيّنة
frame = []
for v in sorted(glob.glob(os.path.join(ROOT, "content/encyclopedia/v*"))):
    for ch in sorted(glob.glob(os.path.join(v, "ch*"))):
        fp = os.path.join(ch, "cards.json")
        if not os.path.exists(fp):
            continue
        for c in json.load(open(fp, encoding="utf-8")).get("cards", []):
            ref = AR(c.get("source_ref", ""))
            m = re.search(r"كود\s*(\d+)\s*·\s*ص\s*(\d+)", ref)
            if not m:
                continue
            code, page = m.group(1), int(m.group(2))
            cands = code_rows.get(code)
            if not cands:
                continue
            for cand in cands:
                pdf_page = page + cand["off"]
                if pdf_page > 0:
                    frame.append({"unit": c["unit_id"], "code": code, "page": page,
                                  "body": c.get("body", ""), "pdf": cand["pdf"], "pdf_page": pdf_page})
                    break

print(f"إطار العيّنة: {len(frame)} بطاقة (وثيقتها على الديسك وإزاحتها مقيسة)")
codes = sorted({x["code"] for x in frame})
print(f"أكواد في الإطار: {len(codes)} → {', '.join(codes[:20])}{' …' if len(codes) > 20 else ''}")

random.seed(SEED)
sample = random.sample(frame, min(N, len(frame)))

def page_text(pdf, page):
    try:
        out = subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), "-enc", "UTF-8", pdf, "-"],
                             capture_output=True, timeout=60)
        return out.stdout.decode("utf-8", "ignore")
    except Exception:
        return ""

def lcs(a, b):
    """أطول نص متطابق — على كلمات، مش حروف، عشان الضوضاء تقل."""
    wa, wb = a.split(), b.split()
    if not wa or not wb:
        return 0, ""
    best, best_s = 0, ""
    # برمجة ديناميكية على الكلمات
    prev = [0] * (len(wb) + 1)
    for i in range(1, len(wa) + 1):
        cur = [0] * (len(wb) + 1)
        for j in range(1, len(wb) + 1):
            if wa[i - 1] == wb[j - 1] and len(wa[i - 1]) > 2:
                cur[j] = prev[j - 1] + 1
                if cur[j] > best:
                    best = cur[j]
                    best_s = " ".join(wa[i - best:i])
        prev = cur
    return best, best_s

results = []
for s in sample:
    txt = norm_text(page_text(s["pdf"], s["pdf_page"]))
    body = norm_text(s["body"])
    n, frag = lcs(body, txt)
    results.append({**s, "match_words": n, "frag": frag[:70], "page_chars": len(txt)})

results.sort(key=lambda r: -r["match_words"])
buckets = {"حرفي (≥ ١٥ كلمة متطابقة)": 0, "جزئي (٦–١٤)": 0, "إعادة صياغة (< ٦)": 0, "صفحة بلا نص (مسح ضوئي)": 0}
for r in results:
    if r["page_chars"] < 50:
        buckets["صفحة بلا نص (مسح ضوئي)"] += 1
    elif r["match_words"] >= 15:
        buckets["حرفي (≥ ١٥ كلمة متطابقة)"] += 1
    elif r["match_words"] >= 6:
        buckets["جزئي (٦–١٤)"] += 1
    else:
        buckets["إعادة صياغة (< ٦)"] += 1

print(f"\nعيّنة: {len(results)} بطاقة · بذرة {SEED}")
for k, v in buckets.items():
    print(f"  {k}: {v} ({round(100*v/len(results))}%)")
print("\nأعلى ١٢ تطابقًا:")
for r in results[:12]:
    print(f"  {r['unit']} كود {r['code']} ص{r['page']} → PDF {r['pdf_page']} · {r['match_words']} كلمة · «{r['frag']}»")
print("\nأقل ٥:")
for r in results[-5:]:
    print(f"  {r['unit']} كود {r['code']} ص{r['page']} · {r['match_words']} كلمة · نص الصفحة {r['page_chars']} حرف")
json.dump(results, open("/tmp/verbatim-sample.json", "w"), ensure_ascii=False, indent=1)
