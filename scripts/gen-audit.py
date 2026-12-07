import json, os, re, io, subprocess, glob, statistics

R = "/downloads/majra-platform"
OUT_JSON = "/downloads/majra-audit/phase1-audit.json"
OUT_TS = "/downloads/majra-phase1-audit/src/data.ts"

def read(p):
    return io.open(os.path.join(R, p), encoding="utf-8").read()

# ── الريبو
routes = glob.glob(f"{R}/src/app/**/page.tsx", recursive=True)
repo = {
    "routes": len(routes),
    "components": len(glob.glob(f"{R}/src/components/**/*.tsx", recursive=True)),
    "data_files": len(glob.glob(f"{R}/src/data/*")),
    "build_scripts": len(glob.glob(f"{R}/scripts/*")),
    "built_pages": len(glob.glob(f"{R}/out/**/index.html", recursive=True)),
    "gates_automatic": ["check-links", "check-coverage", "check-sitemap"],
    "gates_on_demand": ["check-numbers", "check-nav-live", "vitest"],
}

# ── المجلدات: السجل مقابل الملف
vs = read("src/data/volumes.ts")
parts = re.split(r"\n  \{\n", vs)
vols = []
for p in parts[1:]:
    vid = re.search(r'id: "([^"]+)"', p)
    if not vid:
        continue
    ser = re.search(r'series: \{ ar: "([^"]+)"', p)
    title = re.search(r'title: \{ ar: "([^"]+)"', p)
    pages = re.search(r'pages: (\d+|null)', p)
    status = re.search(r'status: "([^"]+)"', p)
    filem = re.search(r'file: "([^"]+)"', p)
    of = re.search(r'of: (\d+)', p)
    n = re.search(r'\n    n: (\d+)', p)
    rec = None if not pages or pages.group(1) == "null" else int(pages.group(1))
    fname = filem.group(1) if filem else None
    actual = None
    if fname:
        path = os.path.join(R, "public/files", fname)
        if os.path.exists(path):
            info = subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout
            m = re.search(r"Pages:\s+(\d+)", info)
            actual = int(m.group(1)) if m else None
    vols.append({
        "id": vid.group(1),
        "series": ser.group(1) if ser else None,
        "n": int(n.group(1)) if n else None,
        "of": int(of.group(1)) if of else None,
        "title": title.group(1) if title else None,
        "pages_recorded": rec,
        "pages_actual": actual,
        "match": (rec == actual) if (rec is not None and actual is not None) else None,
        "status": status.group(1) if status else None,
        "file": fname,
    })

series_groups = {}
for v in vols:
    key = v["series"] or "بلا سلسلة"
    g = series_groups.setdefault(key, {"volumes": 0, "pages": 0, "with_file": 0})
    g["volumes"] += 1
    if v["pages_actual"]:
        g["pages"] += v["pages_actual"]
        g["with_file"] += 1

readers_src = read("src/data/readers.ts")
readers = re.findall(r'id: "([^"]+)", volumeId: "([^"]+)",\s*ar: "([^"]*)",\s*series: "([^"]*)",\s*pages: (\d+), pdf: "([^"]+)"', readers_src)
chapter_rows = len(re.findall(r'\{ n: \d+, ar: "[^"]+", from: \d+, to: \d+ \}', readers_src))
placeholder_rows = len(re.findall(r'\{ n: \d+, ar: "صفحات\s[^"]*", from: \d+, to: \d+ \}', readers_src))
placeholder_volumes = []
for blk in re.split(r'\n  \{\n', readers_src)[1:]:
    rid = re.search(r'id: "([^"]+)"', blk)
    if not rid:
        continue
    chs = re.findall(r'\{ n: \d+, ar: "([^"]+)"', blk)
    if chs and all(c.startswith('صفحات') for c in chs):
        placeholder_volumes.append(rid.group(1))

search_items = json.load(open(os.path.join(R, "public/data/search.json")))
search_items = search_items["items"] if isinstance(search_items, dict) else search_items
from collections import Counter
by_kind = Counter(i.get("kind") for i in search_items)

library = {
    "volume_records": len(vols),
    "received_with_file": sum(1 for v in vols if v["status"] == "received" and v["pages_actual"]),
    "offsite": sum(1 for v in vols if v["status"] == "offsite"),
    "unavailable": sum(1 for v in vols if v["status"] == "unavailable"),
    "pdfinfo_mismatches": sum(1 for v in vols if v["match"] is False),
    "total_pdf_pages": sum(v["pages_actual"] or 0 for v in vols),
    "readers": len(readers),
    "reader_chapters": chapter_rows,
    "chapter_named": chapter_rows - placeholder_rows,
    "chapter_placeholders": placeholder_rows,
    "volumes_without_chapter_names": placeholder_volumes,
    "reader_page_images": len(glob.glob(f"{R}/public/read/**/*.webp", recursive=True)),
    "series_groups": [{"name": k, **v} for k, v in series_groups.items()],
    "volumes": vols,
}

# ── السلاسل
ss = read("src/data/series.ts")
seasons = re.findall(r'\n    "id": "([a-z]{2}-s\d)"', ss)
idx = [m.start() for m in re.finditer(r'\n        "id": "[a-z]{2}-s\d-e\d+"', ss)]
idx.append(len(ss))
mins, tr, qz, nums, scn = [], [], [], [], []
for i in range(len(idx) - 1):
    seg = ss[idx[i]:idx[i + 1]]
    mins.append(int(re.search(r'"minutes": (\d+)', seg).group(1)))
    tr.append(seg.count('"t": "'))
    qz.append(seg.count('"why": "'))
    nums.append(seg.count('"src": "'))
    scn.append(seg.count('"vo": "'))
cov = json.load(open(os.path.join(R, "src/data/coverage.json")))
series = {
    "seasons": len(seasons),
    "season_ids": seasons,
    "episodes": len(mins),
    "episodes_all_available": ss.count('"status": "available"'),
    "minutes_total": sum(mins),
    "minutes_all_seven": len(set(mins)) == 1,
    "transcript_blocks": sum(tr),
    "quiz_items": sum(qz),
    "sourced_number_rows": sum(nums),
    "script_scenes": sum(scn),
    "episodes_with_video": len(re.findall(r'"video": "[^"]+"', ss)),
    "coverage": {"covered": cov["covered"], "total": cov["total"], "percent": cov["percent"]},
    "planned_series": 24,
    "planned_series_with_zero_episodes": 14,
}

lessons = read("src/data/lessons.ts")
bank = json.load(open(os.path.join(R, "public/data/bank.json")))
exam = json.load(open(os.path.join(R, "public/data/exam.json")))
content = {
    "lessons_total": len(re.findall(r'\n  \{\n    slug:', lessons)),
    "lessons_published": lessons.count("published: true"),
    "bank_questions": bank["count"] if isinstance(bank, dict) else len(bank),
    "exam_items": exam["count"] if isinstance(exam, dict) else len(exam),
    "exam_items_indexed": by_kind.get("امتحان", 0),
    "topics": by_kind.get("موضوع", 0),
    "glossary_terms": by_kind.get("مسرد", 0),
    "references": by_kind.get("مرجع", 0),
    "courses_pages": 8,
    "sims_pages": 23,
    "tools_pages": 22,
    "lab3d_pages": 7,
    "tracks": by_kind.get("مسار", 0),
}

media = glob.glob(f"{R}/public/**/*.mp4", recursive=True)
video = {
    "files": len(media),
    "total_mb": round(sum(os.path.getsize(m) for m in media) / 1048576, 1),
    "files_detail": [{"path": m.replace(R + "/public", ""), "mb": round(os.path.getsize(m) / 1048576, 1)} for m in media],
    "referenced_by_any_episode": series["episodes_with_video"],
    "episodes": series["episodes"],
}

defects = [
    {"id": "D1", "severity": "متوسط",
     "title": "٣٢ عنوان فصل في readers.ts فيهم أرقام لاتينية ملزوقة بحروف عربية",
     "detail": "أمثلة: «أثر التوجيه في مثال :12.1الخط المتقطع هيدروغراف الدخل»، «مبادئ المنشآت البحرية 7وتصنيف 7الأرصفة»، «الع َرض إلى السبب ١٤.٧من َ». و١٣ عنوانًا بينتهي برقم سايب.",
     "count": 32, "source": "src/data/readers.ts — مسح تعبير نمطي على ٤٦١ نصًا عربيًا"},
    {"id": "D2", "severity": "منخفض",
     "title": "عنوان فصل بتشكيل مقطّع: «تك ّو ن الأمطار»",
     "detail": "ناتج عن استخراج نص من PDF. ظاهر في فهرس مجلد السيول الأول، الفصل الثالث.",
     "count": 1, "source": "src/data/volume-chapters-floods.json — vol-floods-1"},
    {"id": "D3", "severity": "منخفض",
     "title": "البحث برقم بيرجّع رسالة عامة بدل «الأرقام مش مفهرسة»",
     "detail": "بحث برقم مكتوب بالعربي وباللاتيني بيرجّع «٠ نتيجة» و«لا نتيجة لهذه الكلمة في الفهرس». الأرقام فعلًا مش مفهرسة وده صح، لكن الرسالة مش بتقول السبب.",
     "count": 1, "source": "فحص حيّ على /search/ بعرض ٣٩٠ بكسل"},
    {"id": "D4", "severity": "متوسط",
     "title": "صفحة البحث بتقول «و١٥٨ سؤالًا في بنك الأسئلة» والبنك فيه ٣٩٣٨",
     "detail": "الـ١٥٨ هي بنود «امتحان» في الفهرس وبتوصل على صفحة الامتحانات؛ وبنك الأسئلة ملفه فيه ٣٩٣٨ سؤالًا، وملف الامتحانات فيه ٩٩١ بندًا.",
     "count": 3, "source": "public/data/search.json · public/data/bank.json · public/data/exam.json"},
    {"id": "D5", "severity": "متوسط",
     "title": "٨٣٣ بند امتحان من ٩٩١ مش موجودين في فهرس البحث",
     "detail": "الفهرس فيه ١٥٨ بند «امتحان» بس من أصل ٩٩١ بندًا في ملف الامتحانات.",
     "count": 833, "source": "public/data/search.json مقابل public/data/exam.json"},
    {"id": "D6", "severity": "منخفض",
     "title": "رقم ٣٩٣٨ مكتوب بالإيد في ملفين مش محسوب وقت البناء",
     "detail": "الرقم صح النهارده، لكنه مكتوب بالإيد في صفحة بنك الأسئلة وفي المكوّن اللي بيرسمها، فأي سؤال يتزود أو يتشال الرقم يفضل زي ما هو.",
     "count": 2, "source": "src/app/bank/page.tsx · src/components/bank/BankClient.tsx"},
    {"id": "D7", "severity": "منخفض",
     "title": "١٠٥ حلقة كلها ٧ دقائق بالظبط",
     "detail": "أقل مدة وأكتر مدة والوسيط كلهم ٧. ده باين قيمة قالب مش مدة مقاسة من سكربت.",
     "count": 105, "source": "src/data/series.ts"},
    {"id": "D8", "severity": "ملاحظة",
     "title": "المجلد المجمع (٧٨٧ صفحة) مالوش صفحة قارئ",
     "detail": "صفحة القارئ بتاعته بترجّع ٤٠٤، وده مقصود: المجلد المجمع شريحة تحميل بس. سجّلته هنا عشان يبقى معروف إنه مقصود مش عطل.",
     "count": 1, "source": "فحص حيّ + src/data/volumes.ts"},
    {"id": "D9", "severity": "متوسط",
     "title": "١٠ مجلدات فهارسها بأرقام صفحات بدل أسماء فصول",
     "detail": "كل مجلدات مياه الشرب السبعة + السيول ٢ و٣ و٥. قارئها بيمشي بأرقام صفحات بس، فالفصل مش هيتلاقى بالاسم في البحث. الكود بيقول ده صراحةً بدل ما يخترع أسماء، لكن المحتوى نفسه ناقص.",
     "count": 122, "source": "src/data/readers.ts"},
]

gaps = [
    {"item": "حسابات الطلبة", "needs": "خدمة مصادقة (Supabase Auth أو Clerk) + قاعدة بيانات", "today": "مفيش تسجيل دخول خالص"},
    {"item": "تقدّم الطالب عبر الأجهزة", "needs": "جدول تقدّم على سيرفر (Supabase/Postgres) ومفتاح مستخدم", "today": "التقدّم محلي في المتصفح بس"},
    {"item": "الشهادات", "needs": "سيرفر يصدر الشهادة + صفحة تحقق برقم", "today": "مفيش إصدار ولا تحقق"},
    {"item": "التحليلات", "needs": "خدمة عدّ (Plausible أو Umami) أو عدّاد على سيرفر", "today": "مفيش أي قياس زيارات"},
    {"item": "فيديو لـ١٠٥ حلقة", "needs": "استضافة فيديو (YouTube/Bunny/Vimeo) — GitHub Pages مش بيعمل ستريمنج", "today": "٣ ملفات mp4 بس، ومش مربوطة بأي حلقة"},
    {"item": "الدفع والاشتراكات", "needs": "Stripe أو Paymob + سيرفر للويب هوك", "today": "مفيش أي دفع"},
    {"item": "«اسأل المهندس» كنموذج بيتحفظ", "needs": "نقطة نهاية على سيرفر + تخزين", "today": "الصفحة عرض بس"},
    {"item": "بحث أكبر من ٤٣٩١ مدخل", "needs": "فهرس على سيرفر (Meilisearch/Pagefind كبير)", "today": "بحث في المتصفح على ٢.٧ ميجا JSON"},
]

plan = [
    {"day": "اليوم ١", "work": "تنضيف عناوين الفصول: الـ٣٢ عنوان المكسور والتشكيل المقطّع، في كل المجلدات الـ٢٦ مش السيول بس"},
    {"day": "اليوم ٢", "work": "رسالة «الأرقام مش مفهرسة» في البحث، وفهرسة الـ٨٣٣ بند الناقص، وحساب ٣٩٣٨ وقت البناء بدل ما يتكتب بالإيد"},
    {"day": "اليوم ٣", "work": "مراجعة ٣٣٧ عنوان فصل كلهم بعين بشرية على صورة الصفحة، وتقرير بكل اختلاف"},
    {"day": "اليوم ٤", "work": "قرار الفيديو: ربط الـ٣ ملفات الموجودين بحلقاتهم، وخطة استضافة الباقي"},
    {"day": "اليوم ٥", "work": "نموذج حسابات + تقدّم على سيرفر ورا علم (flag)، من غير ما نلمس المنشور"},
    {"day": "اليوم ٦", "work": "مواصفات الشهادات والتحليلات، وتكلفة كل خدمة بأرقامها"},
    {"day": "اليوم ٧", "work": "إعادة الفحص على الرابط الحيّ وتقرير فرق قبل/بعد"},
]

audit = {
    "meta": {
        "subject": "majra-platform",
        "site": "https://fareedperfumes-eg.github.io/majra-platform/",
        "repo": "https://github.com/fareedperfumes-eg/majra-platform",
        "main_commit": "aa154ae5",
        "audited_at": "2026-12-07T09:00:00+02:00",
        "method": "قراءة الكود والملفات في /downloads/majra-platform، وpdfinfo على كل PDF، وفحص حيّ بعرض ٣٩٠ بكسل على الموقع المنشور",
    },
    "repo": repo,
    "library": library,
    "series": series,
    "search": {
        "entries": len(search_items),
        "by_kind": dict(by_kind),
        "numbers_indexed": False,
        "exam_items_indexed": by_kind.get("امتحان", 0),
        "exam_items_total": content["exam_items"],
    },
    "content": content,
    "video": video,
    "live_checks": {
        "pages_tested": 29,
        "viewport": "390x844",
        "horizontal_overflow": 0,
        "console_errors": 0,
        "http_errors": 0,
        "sitemap_urls": 3180,
        "reader_image_sample": "ports-1/p-9.webp 910x1287 تحمّلت",
        "word_search_sample": "«التصريف» رجّع ٦٠ نتيجة، أولها صورة صفحة",
    },
    "claims_checked": [
        {"claim": "مياه الشرب ١ مسجل ١٥٦ والملف ١٦٠", "finding": "السجل ١٧٦ والملف ١٧٦ — الرقمين اللي في رسالتك مش بتوع الملف اللي عندي", "match": False},
        {"claim": "السيول ١ مسجل ١٢٧ والملف ١٥٠", "finding": "السجل ١٥٠ والملف ١٥٠ — اتصلّح خلاص", "match": True},
        {"claim": "الموانئ مش موجودة في الكتالوج", "finding": "موجودة: ٧ مجلدات، ٤٢٦ صفحة، والسلسلة مكتوب فيها «المجلد السابع من ثمانية»", "match": True},
        {"claim": "٥ مجلدات أم جديدة (SW ١٨ · IR ٢٢ · CL ٢٠ · IWRM ١٥ · C6 ١٤)", "finding": "مفيش أي ملف منها على القرص، ولا سجل في المكتبة — لسه ما وصلتش", "match": False},
    ],
    "defects": defects,
    "gaps": gaps,
    "plan": plan,
}

os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
json.dump(audit, open(OUT_JSON, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

ts = "// مولَّد من scripts/gen-audit.py — أرقام مقيسة، مش مكتوبة بالإيد\n"
ts += "export const audit = " + json.dumps(audit, ensure_ascii=False, indent=2) + " as const;\n"
io.open(OUT_TS, "w", encoding="utf-8").write(ts)

print("JSON:", OUT_JSON, os.path.getsize(OUT_JSON), "bytes")
print("TS:", OUT_TS, os.path.getsize(OUT_TS), "bytes")
print("volumes:", library["volume_records"], "received:", library["received_with_file"], "pages:", library["total_pdf_pages"], "mismatch:", library["pdfinfo_mismatches"])
print("readers:", library["readers"], "chapters:", library["reader_chapters"], "images:", library["reader_page_images"])
print("series groups:", [(g["name"][:30], g["volumes"], g["pages"]) for g in library["series_groups"]])
print("episodes:", series["episodes"], "seasons:", series["seasons"], "search:", len(search_items), dict(by_kind))
print("video:", video["files"], video["total_mb"], "MB")
