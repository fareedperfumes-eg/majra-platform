"""رندر صفحة PDF لكروب PNG بالـdpi المطلوب.

الاستخدام:
  python3 scripts/co_render.py <pdf> <pdf_page> <out.png> [dpi]

الجداول والمعاملات: 400 dpi. الصفحات النصية: 300 dpi.
"""
import subprocess
import sys
import os


def render(pdf, pdf_page, out, dpi=400):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    base = out[:-4] if out.endswith(".png") else out
    subprocess.run(
        ["pdftoppm", "-f", str(pdf_page), "-l", str(pdf_page), "-r", str(dpi),
         "-png", "-singlefile", pdf, base],
        check=True,
    )
    if not os.path.exists(base + ".png"):
        raise SystemExit("الرندر فشل: " + out)
    return base + ".png"


if __name__ == "__main__":
    pdf, page, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    dpi = int(sys.argv[4]) if len(sys.argv) > 4 else 400
    print(render(pdf, page, out, dpi))
