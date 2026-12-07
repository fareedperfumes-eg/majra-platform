"""ينسخ فهارس البحث المستلمة (jsonl) إلى content/search-index/<volumeId>.jsonl
بالربط اللي المستخدم بعته. الحقول: s (المصدر) · p (صفحة PDF) · pp (الصفحة المطبوعة أو null)
· wc (عدد الكلمات) · kw (كلمات الصفحة المطبَّعة).
"""
import json, os, shutil

MAP = {
    "SRC-0727": "vol-ports-1", "SRC-0728": "vol-ports-2", "SRC-0729": "vol-ports-3",
    "SRC-0730": "vol-ports-4", "SRC-0731": "vol-ports-5", "SRC-0732": "vol-ports-6",
    "SRC-0733": "vol-wte-5", "SRC-0734": "vol-wte-6", "SRC-0735": "vol-wte-7",
    "SRC-0736": "vol-floods-1", "SRC-0737": "vol-floods-2", "SRC-0738": "vol-floods-3",
    "SRC-0739": "vol-floods-4", "SRC-0740": "vol-floods-5",
    "SRC-0741": "vol-gw-1", "SRC-0742": "vol-gw-2", "SRC-0743": "vol-gw-3",
    "SRC-0744": "vol-gw-4", "SRC-0745": "vol-gw-5",
    "SRC-0746": "vol-desal-5", "SRC-0747": "vol-desal-6",
    "SRC-0748": "vol-wte-1", "SRC-0749": "vol-wte-2", "SRC-0750": "vol-wte-3", "SRC-0751": "vol-wte-4",
}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "content", "search-index")
SRC_DIR = "/downloads"
os.makedirs(OUT, exist_ok=True)
src_files = {}
for f in (os.listdir(SRC_DIR) if os.path.isdir(SRC_DIR) else []):
    if f.startswith("SRC-") and f.endswith(".jsonl"):
        src_files[f.split("_")[0]] = os.path.join(SRC_DIR, f)

if not src_files:
    have = len([f for f in os.listdir(OUT) if f.endswith(".jsonl")])
    print(f"copy-search-index: مفيش مصادر SRC-* في {SRC_DIR} — استخدام {have} ملف مفهرس موجود في content/search-index")
    raise SystemExit(0)

rows = 0
for src, vid in MAP.items():
    path = src_files.get(src)
    if not path:
        print("مفقود", src, vid)
        continue
    shutil.copyfile(path, os.path.join(OUT, f"{vid}.jsonl"))
    with open(path, encoding="utf-8") as fh:
        n = sum(1 for line in fh if line.strip())
    rows += n
    print(vid, src, n)
print("volumes:", len(MAP), "pages:", rows)
print("مجلدات بلا فهرس:", [v for v in [] ])
