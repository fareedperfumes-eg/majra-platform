import json, io, os, re, subprocess, unicodedata

PDF = "/downloads/MAWRID_Vol7_Ops_Econ_Smart_Fixed-2932c322.pdf"
ROOT = "/downloads/majra-platform"
VID = "vol-ports-7"

def norm(s):
    s = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', s)          # تشكيل وتطويل
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')
    s = s.replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[^\w\s]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

# ── نص كل صفحة
pages = {}
for p in range(1, 53):
    out = subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), PDF, '-'],
                         capture_output=True, text=True).stdout
    pages[p] = out.replace('\u202b', '').replace('\u202c', '').replace('\u200f', '').replace('\u200e', '')

# ── فصول من صفحة المحتويات: السطور اللي مش بتبدأ بترقيم بند (x.y)
toc = pages[2] + pages.get(3, '')
chapters = []
for line in toc.split('\n'):
    t = line.strip().strip('\u202a\u202b\u202c').strip()
    if not t or 'المحتويات' in t or t in ('الفقرة', 'العنوان'):
        continue
    if re.match(r'^[\u0660-\u0669\d]+\s*[.٫]', t):   # بند ١.٢
        continue
    t = re.sub(r'[\u0660-\u0669\d]+\s*$', '', t).strip()   # رقم صفحة ملزوق في الآخر
    if len(t) < 8:
        continue
    if chapters and norm(chapters[-1]) == norm(t):
        continue
    chapters.append(t)

# ── صفحة بداية كل فصل: أول صفحة بعد ٣ فيها عنوان الفصل
def find_page(title):
    key = norm(title)[:40]
    for p in range(3, 53):
        if key and key in norm(pages[p]):
            return p
    return None

chap = []
for i, t in enumerate(chapters, 1):
    chap.append({"n": i, "ar": t, "page": find_page(t)})

# ── صور الصفحات
img_dir = os.path.join(ROOT, "public/read/ports-7")
os.makedirs(img_dir, exist_ok=True)
tmp = "/tmp/ports7"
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

# ── PDF للتنزيل
files_dir = os.path.join(ROOT, "public/files")
os.makedirs(files_dir, exist_ok=True)
pdf_name = "MAWRID_Vol7_Ops_Econ_Smart_Fixed.pdf"
subprocess.run(['cp', PDF, os.path.join(files_dir, pdf_name)], check=True)

# ── فهرس البحث للصفحات
rows = []
for p in range(1, 53):
    words = [w for w in re.findall(r'[\u0621-\u064A\w]+', pages[p]) if len(w) > 2]
    kw = []
    for w in words:
        n = norm(w)
        if len(n) > 2 and n not in kw:
            kw.append(n)
    rows.append({"s": "MAWRID-V7", "p": p, "pp": p, "wc": len(words), "kw": kw[:28]})
with io.open(os.path.join(ROOT, "content/search-index", f"{VID}.jsonl"), 'w', encoding='utf-8') as fh:
    for r in rows:
        fh.write(json.dumps(r, ensure_ascii=False) + "\n")

print(json.dumps({"chapters": chap, "images": imgs, "pdf": pdf_name, "pages": 52,
                  "kw_rows": len(rows)}, ensure_ascii=False, indent=1))
