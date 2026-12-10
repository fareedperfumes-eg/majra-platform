#!/bin/sh
# يتحقق إن الموقع المنشور بيشتغل فعلًا.
# قاعدة: المسار بيتسحب حرفيًا من الـHTML — مش بيتبني هنا. لو الفحص بيبني المسار بنفسه،
# بيبقى بيفحص نفسه مش الموقع. وكل محاولة بتسحب HTML جديد من غير كاش.
# ٣ محاولات بفاصل ٤٥ ثانية. لو التلاتة فشلت، النشر فاشل فعلًا.
SITE="https://fareedperfumes-eg.github.io/majra-platform/"
INNER="https://fareedperfumes-eg.github.io/majra-platform/encyclopedia/v9/ch05/"
ATTEMPTS=3

# نضارة out/: البناء المقطوع لازم يبان فشل، مش يتصلح بإعادة المحاولة أو بحذف المجلد.
# المرجع: آخر كوميت لمس المحتوى أو الكود أو الملفات العامة — مش أي كوميت (كوميت التوثيق مش بناء).
if [ ! -d out ]; then
  echo "RESULT: FAIL — مجلد out/ مش موجود، مفيش حاجة تتنشر"
  exit 1
fi
TOTAL=$(find out -type f | wc -l | tr -d ' ')
HTML=$(find out -name '*.html' | wc -l | tr -d ' ')
COMMIT_TS=$(git log -1 --format=%ct -- content src public 2>/dev/null)
STALE=$(find out -name '*.html' ! -newermt "@$COMMIT_TS" | wc -l | tr -d ' ')
echo "نضارة out/: $TOTAL ملف · $HTML صفحة · صفحة أقدم من آخر كوميت محتوى/كود: $STALE"
if [ "$HTML" -lt 4000 ] || [ "$TOTAL" -lt 10000 ]; then
  echo "RESULT: FAIL — out/ ناقص ($TOTAL ملف · $HTML صفحة) — البناء مقطوع"
  exit 1
fi
if [ "$STALE" -ne 0 ]; then
  echo "RESULT: FAIL — $STALE صفحة في out/ أقدم من آخر كوميت (بناء قديم/مقطوع)"
  exit 1
fi

i=1
while [ "$i" -le "$ATTEMPTS" ]; do
  TMP=$(mktemp)
  html=$(curl -s -H "Cache-Control: no-cache" -H "Pragma: no-cache" -o "$TMP" -w "%{http_code}" "$SITE?verify=$i-$(date +%s)")
  assets=$(grep -oE '(href|src)="[^"]+\.(css|js)"' "$TMP" | sed -E 's/^(href|src)="//; s/"$//' | head -3)
  fail=0
  inner=$(curl -s -H "Cache-Control: no-cache" -o /dev/null -w "%{http_code}" "$INNER?verify=$i")
  echo "محاولة $i — الصفحة: $html · داخلية: $inner"
  [ "$inner" = "200" ] || fail=1
  if [ "$html" != "200" ] || [ -z "$assets" ]; then
    fail=1
  else
    n=0
    for a in $assets; do
      n=$((n+1))
      # المسار زي ما هو في الـHTML، بيتطلب من الدومين من غير أي تعديل
      case "$a" in
        http*) url="$a" ;;
        /*) url="https://fareedperfumes-eg.github.io$a" ;;
        *) url="https://fareedperfumes-eg.github.io/majra-platform/$a" ;;
      esac
      ac=$(curl -s -o /dev/null -w "%{http_code}" "$url")
      echo "  أصل $n: $ac  $a"
      [ "$ac" = "200" ] || fail=1
    done
  fi
  rm -f "$TMP"
  if [ "$fail" = "0" ]; then
    echo "RESULT: OK — الصفحة وأصولها كلهم 200 (محاولة $i من $ATTEMPTS)"
    exit 0
  fi
  i=$((i+1))
  [ "$i" -le "$ATTEMPTS" ] && sleep 45
done
echo "RESULT: FAIL — ٣ محاولات وكلها فيها أصل مش 200"
exit 1
