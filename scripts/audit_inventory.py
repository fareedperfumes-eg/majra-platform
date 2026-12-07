import json, os, re, subprocess, io, glob

ROOT = "/downloads/majra-platform"
out = {}

# ── A) الريبو
routes = sorted(glob.glob(f"{ROOT}/src/app/**/page.tsx", recursive=True))
out["repo"] = {
    "routes": len(routes),
    "route_list": [r.replace(ROOT + "/src/app", "").replace("/page.tsx", "") or "/" for r in routes],
    "components": len(glob.glob(f"{ROOT}/src/components/**/*.tsx", recursive=True)),
    "data_files": len(glob.glob(f"{ROOT}/src/data/*")),
    "scripts": sorted(os.path.basename(x) for x in glob.glob(f"{ROOT}/scripts/*")),
    "out_html": len(glob.glob(f"{ROOT}/out/**/index.html", recursive=True)),
}

# ── B) المجلدات: السجل مقابل الملف الحقيقي
vs = io.open(f"{ROOT}/src/data/volumes.ts", encoding="utf-8").read()
entries = re.findall(r'id: "(vol-[^"]+)"[\s\S]{0,600}?title: \{ ar: "([^"]+)"[\s\S]{0,200}?pages: (\d+)[\s\S]{0,120}?status: "([^"]+)"[\s\S]{0,160}?file: "([^"]+)"', vs)
vols = []
files_dir = f"{ROOT}/public/files"
for vid, title, pages, status, fname in entries:
    path = os.path.join(files_dir, fname)
    real = None
    if os.path.exists(path):
        try:
            info = subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout
            m = re.search(r"Pages:\s+(\d+)", info)
            real = int(m.group(1)) if m else None
        except Exception:
            real = None
    vols.append({
        "id": vid, "title": title, "pages_recorded": int(pages),
        "pages_actual": real, "match": (real == int(pages)) if real else None,
        "status": status, "file": fname,
        "file_present": os.path.exists(path),
        "file_bytes": os.path.getsize(path) if os.path.exists(path) else 0,
    })
out["volumes"] = {"count": len(vols), "items": vols,
                  "mismatch": [v for v in vols if v["match"] is False],
                  "missing_file": [v for v in vols if not v["file_present"]]}

# ── C) الفيديو والصور
media = []
for ext in ("mp4", "webm", "mov", "m4v"):
    media += glob.glob(f"{ROOT}/public/**/*.{ext}", recursive=True)
imgs = glob.glob(f"{ROOT}/public/**/*.webp", recursive=True) + glob.glob(f"{ROOT}/public/**/*.jpg", recursive=True) + glob.glob(f"{ROOT}/public/**/*.png", recursive=True)
out["media"] = {
    "video_files": len(media),
    "video_list": [{"path": m.replace(ROOT + "/public", ""), "bytes": os.path.getsize(m)} for m in media],
    "images": len(imgs),
    "pdfs_in_public": len(glob.glob(f"{ROOT}/public/**/*.pdf", recursive=True)),
    "page_images_reader": len(glob.glob(f"{ROOT}/public/read/**/*.webp", recursive=True)),
}

# ── فيديو مذكور في البيانات
series_src = io.open(f"{ROOT}/src/data/series.ts", encoding="utf-8").read()
out["media"]["video_refs_in_series"] = len(re.findall(r'"video":\s*"[^"]+"', series_src))
out["media"]["episodes_with_video_field"] = len(re.findall(r'video:\s*\{', series_src)) + len(re.findall(r'"video":\s*"', series_src))

print(json.dumps(out, ensure_ascii=False, indent=1))
