"""قياس اللي البوابة مش مغطياه — أرقام حقيقية من out/ والبيانات."""
import json, os, re, glob

ROOT = "/downloads/majra-platform"
OUT = f"{ROOT}/out"
BASE = "/majra-platform"

def walk(d, acc=None):
    acc = acc if acc is not None else []
    for e in os.scandir(d):
        if e.is_dir():
            walk(e.path, acc)
        elif e.name.endswith(".html"):
            acc.append(e.path)
    return acc

pages = walk(OUT)
ext = set()
anchors = 0
css_urls = 0
for p in pages:
    h = open(p, encoding="utf-8", errors="ignore").read()
    for m in re.finditer(r'(?:href|src)="(https?://[^"]+)"', h):
        ext.add(m.group(1))
    anchors += len(re.findall(r'href="#[^"]+"', h))
    css_urls += len(re.findall(r'url\((["\']?)/[^)]+\)', h))
for f in glob.glob(f"{OUT}/**/*.css", recursive=True):
    css_urls += len(re.findall(r'url\((["\']?)/[^)]+\)', open(f, encoding="utf-8", errors="ignore").read()))

# روابط البيانات (بحث/بنك/مراجع) — مش href في HTML، البوابة مش شايفاها
data_urls = set()
for f in glob.glob(f"{ROOT}/public/data/*.json"):
    try:
        d = json.load(open(f, encoding="utf-8"))
    except Exception:
        continue
    def scan(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("url", "href", "link") and isinstance(v, str) and v.startswith("/"):
                    data_urls.add(v)
                else:
                    scan(v)
        elif isinstance(o, list):
            for v in o:
                scan(v)
    scan(d)
    print(os.path.basename(f), "→ روابط داخلية في البيانات:", len(data_urls))

def exists(u):
    u = u.split("#")[0].split("?")[0]
    if u.startswith(BASE):
        u = u[len(BASE):] or "/"
    rel = u.lstrip("/")
    cands = [f"{OUT}/{rel}", f"{OUT}/{rel}.html", f"{OUT}/{rel}/index.html"] if rel else [f"{OUT}/index.html"]
    return any(os.path.exists(c) for c in cands)

broken = sorted(u for u in data_urls if not exists(u))
sm = open(f"{OUT}/sitemap.xml", encoding="utf-8").read() if os.path.exists(f"{OUT}/sitemap.xml") else ""
sitemap_urls = re.findall(r"<loc>([^<]+)</loc>", sm)

print("صفحات HTML:", len(pages))
print("لينكات خارجية مختلفة (مش متفحوصة):", len(ext))
print("روابط #داخلية (anchors) مش متفحوصة:", anchors)
print("url() في CSS/الستايل (مش متفحوصة):", css_urls)
print("روابط داخلية جوه ملفات البيانات (مش متفحوصة):", len(data_urls), "منها مكسور:", len(broken))
for b in broken[:8]:
    print("   مكسور:", b)
print("روابط sitemap (مش متفحوصة):", len(sitemap_urls))
print("sitemap فيها روابط مكسورة محليًا:", sum(1 for u in sitemap_urls if not exists(u.replace("https://fareedperfumes-eg.github.io", ""))))
