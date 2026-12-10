#!/bin/sh
# يتحقق إن الموقع المنشور بيشتغل فعلًا: الصفحة 200، وأول ٣ أصول (CSS/JS) من الـHTML كلهم 200.
# البيلد الأخضر مش دليل إن الموقع شغال — الفحص ده هو الدليل.
SITE="https://fareedperfumes-eg.github.io/majra-platform/"
TMP=$(mktemp)
code=$(curl -s -o "$TMP" -w "%{http_code}" "$SITE")
echo "الصفحة: $code"
[ "$code" = "200" ] || { echo "FAIL — الصفحة مش 200"; rm -f "$TMP"; exit 1; }

# أول ٣ أصول CSS/JS من الـHTML
assets=$(grep -oE '(href|src)="[^"]+\.(css|js)"' "$TMP" | sed -E 's/^(href|src)="//; s/"$//' | head -3)
[ -n "$assets" ] || { echo "FAIL — مفيش أصول في الصفحة"; rm -f "$TMP"; exit 1; }

fail=0
n=0
for a in $assets; do
  n=$((n+1))
  case "$a" in
    http*) url="$a" ;;
    /*) url="https://fareedperfumes-eg.github.io$a" ;;
    *) url="https://fareedperfumes-eg.github.io/majra-platform/$a" ;;
  esac
  ac=$(curl -s -o /dev/null -w "%{http_code}" "$url")
  echo "أصل $n: $ac  $url"
  [ "$ac" = "200" ] || fail=1
done
rm -f "$TMP"
[ "$fail" = "0" ] && echo "RESULT: OK — الصفحة وأصولها كلهم 200" || { echo "RESULT: FAIL — في أصل مش 200"; exit 1; }
