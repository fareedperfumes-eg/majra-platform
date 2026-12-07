#!/usr/bin/env python3
"""Register the platform-authored chapters in the legacy curriculum data.

Reads content/topics/auth-*.json (authored: true) and writes
public/legacy/data/authored-topics.js, which pushes one track and the chapter
entries onto window.TRACKS / window.TOPICS. Purely additive: nothing that the
legacy data files already define is removed or rewritten, and the file guards
against being loaded twice.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOPICS_DIR = ROOT / "content" / "topics"
OUT = ROOT / "public" / "legacy" / "data" / "authored-topics.js"


def load_authored():
    rows = []
    for path in sorted(TOPICS_DIR.glob("auth-*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        if not data.get("authored"):
            continue
        rows.append(
            {
                "id": data["id"],
                "title": data["title"],
                "summary": data["summary"],
                "minutes": data["minutes"],
            }
        )
    return rows


def main():
    rows = load_authored()
    if not rows:
        raise SystemExit("no authored topics found")
    lines = []
    lines.append("/* مولَّد: تسجيل الفصول المكتوبة على المنصة في النسخة القديمة.")
    lines.append("   إضافة فقط: بيضيف مسار وموضوعاته، ومش بيلمس أي مسار أو موضوع موجود.")
    lines.append("   المولِّد: scripts/gen_legacy_authored.py */")
    lines.append("(function () {")
    lines.append('  window.TRACKS = window.TRACKS || [];')
    lines.append('  window.TOPICS = window.TOPICS || [];')
    lines.append('  if (window.__AUTHORED_REGISTERED) return;')
    lines.append('  window.__AUTHORED_REGISTERED = true;')
    lines.append("  var ids = " + json.dumps([r["id"] for r in rows], ensure_ascii=False) + ";")
    lines.append("  var entries = " + json.dumps(rows, ensure_ascii=False, indent=1) + ";")
    lines.append("  if (!window.TRACKS.some(function (t) { return t.id === \"authored\"; })) {")
    lines.append("    window.TRACKS.push({")
    lines.append('      id: "authored",')
    lines.append('      icon: "book",')
    lines.append('      title: { ar: "فصول مكتوبة على المنصة", en: "Chapters written on the platform" },')
    lines.append('      short: { ar: "تأليف من عندنا — بلا مصدر مكتبي", en: "Authored here, no library source" },')
    lines.append(
        '      desc: { ar: "فصول اتكتبت على المنصة نفسها، ومفيش لها فصل مقابل في المكتبة. كل رقم فيها إما معطى معلن أو ناتج من معادلة مطبوعة على نفس الصفحة.",'
        ' en: "Chapters written on the platform itself, with no library counterpart. Every number is a declared given or comes from an equation printed on the page." },'
    )
    lines.append('      levels: [{ id: "authored-v1", title: { ar: "الفصول المكتوبة", en: "Authored chapters" }, topics: ids }]')
    lines.append("    });")
    lines.append("  }")
    lines.append("  entries.forEach(function (e) {")
    lines.append('    if (window.TOPICS.some(function (t) { return t.id === e.id; })) return;')
    lines.append('    window.TOPICS.push({ id: e.id, track: "authored", level: 1, status: "built", authored: true, min: e.minutes, title: e.title, summary: e.summary });')
    lines.append("  });")
    lines.append("})();")
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} with {len(rows)} chapters")


if __name__ == "__main__":
    main()
