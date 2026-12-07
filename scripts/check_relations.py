"""جرد كل علاقة LTR جوه سطر عربي في حلقات السلسلة، بالكود بوينتس.

الفحص ده مش بيحكم صح أو غلط لوحده: بيطلّع السطور اللي فيها كسر أو طرفين معادلة
عشان تتقارن بصورة صفحة المصدر، لأن استخراج النص من PDF بيقلب الكسور المطبوعة فوق بعض.
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "content" / "series" / "fd-s1"
ISO = re.compile(r"\u2066([^\u2069]*)\u2069")
KEY = re.compile(r"[/=]")


def runs(text):
    return ISO.findall(text)


def cp(s):
    return " ".join(f"{c}" if 32 <= ord(c) < 127 else f"U+{ord(c):04X}" for c in s)


def main():
    total = 0
    for f in sorted(ROOT.glob("e*.json"), key=lambda p: int(p.stem[1:])):
        ep = json.loads(f.read_text(encoding="utf-8"))
        hits = []
        for i, sc in enumerate(ep["script"]["scenes"], 1):
            for r in runs(sc["screen"]):
                if KEY.search(r):
                    hits.append(("screen", i, r))
        for i, r in enumerate(ep["rules"], 1):
            for m in runs(r["rule"]):
                if KEY.search(m):
                    hits.append(("rule", i, m))
        for i, n in enumerate(ep["numbers"], 1):
            if KEY.search(n["v"].strip("\u2066\u2069")):
                hits.append(("num", i, n["v"].strip("\u2066\u2069")))
            for m in runs(n.get("what", "")):
                if KEY.search(m):
                    hits.append(("num-what", i, m))
        for i, q in enumerate(ep["quiz"], 1):
            for o in q["options"]:
                for m in runs(o):
                    if KEY.search(m):
                        hits.append(("quiz", i, m))
        if hits:
            print(f"== {ep['id']} ({len(hits)} علاقة)")
            for kind, i, r in hits:
                total += 1
                print(f"  {kind}#{i}: {r}")
                print(f"        cp: {cp(r)}")
    print(f"إجمالي {total} علاقة")


if __name__ == "__main__":
    sys.exit(main())
