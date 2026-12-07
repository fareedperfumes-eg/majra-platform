import json, io, os, re, subprocess

PDF = "/downloads/MAWRID_Vol8_Cases_Toolkit_Fixed-c3e48033.pdf"
ROOT = "/downloads/majra-platform"
VID = "vol-ports-8"
NPAGES = 116

def norm(s):
    s = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')
    s = s.replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[^\w\s]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

pages = {}
for p in range(1, NPAGES + 1):
    out = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), PDF, '-'],
                         capture_output=True, text=True).stdout
    pages[p] = out.replace('\u202b', '').replace('\u202c', '').replace('\u200f', '').replace('\u200e', '')

# ── فصول من صفحة المحتويات
toc = "\n".join(pages[p] for p in range(2, 7))
chapters = []
for line in toc.split('\n'):
    t = line.strip().strip('\u202a\u202b\u202c').strip()
    if not t or 'المحتويات' in t or t in ('الفقرة', 'العنوان'):
        continue
    if re.match(r'^[\u0660-\u0669\d]+\s*[.٫]', t):
        continue
    t = re.sub(r'[\u0660-\u0669\d]+\s*$', '', t).strip()
    if len(t) < 8:
        continue
    if chapters and norm(chapters[-1]) == norm(t):
        continue
    chapters.append(t)

def find_page(title):
    key = norm(title)[:40]
    for p in range(3, NPAGES + 1):
        if key and key in norm(pages[p]):
            return p
    return None

chap = []
for i, t in enumerate(chapters, 1):
    chap.append({"n": i, "ar": t, "page": find_page(t)})

# ── صور الصفحات
img_dir = os.path.join(ROOT, "public/read/ports-8")
os.makedirs(img_dir, exist_ok=True)
tmp = "/tmp/ports8"
os.makedirs(tmp, exist_ok=True)
if not [f for f in os.listdir(tmp) if f.endswith('.png')]:
    subprocess.run(['pdftoppm', '-r', '96', '-png', PDF, os.path.join(tmp, 'pg')], check=True)
for f in sorted(os.listdir(tmp)):
    m = re.search(r'pg-?(\d+)\.png$', f)
    if not m:
        continue
    n = int(m.group(1))
    subprocess.run(['convert', os.path.join(tmp, f), '-quality', '82',
                    os.path.join(img_dir, f'p-{n}.webp')], check=True)
imgs = len([f for f in os.listdir(img_dir) if f.endswith('.webp')])

pdf_name = "MAWRID_Vol8_Cases_Toolkit_Fixed.pdf"
subprocess.run(['cp', PDF, os.path.join(ROOT, "public/files", pdf_name)], check=True)

rows = []
for p in range(1, NPAGES + 1):
    words = [w for w in re.findall(r'[\u0621-\u064A\w]+', pages[p]) if len(w) > 2]
    kw = []
    for w in words:
        n2 = norm(w)
        if len(n2) > 2 and n2 not in kw:
            kw.append(n2)
    rows.append({"s": "MAWRID-V8", "p": p, "pp": p, "wc": len(words), "kw": kw[:28]})
with io.open(os.path.join(ROOT, "content/search-index", f"{VID}.jsonl"), 'w', encoding='utf-8') as fh:
    for r in rows:
        fh.write(json.dumps(r, ensure_ascii=False) + "\n")

print(json.dumps({"chapters": chap, "images": imgs, "pdf": pdf_name, "pages": NPAGES, "kw_rows": len(rows)},
                 ensure_ascii=False, indent=1))
