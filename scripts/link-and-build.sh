#!/bin/sh
# link-and-build.sh — يربط فيديو/فيديوهات الحلقات بأصول الـrelease ثم يولّد series.ts.
#
#   sh scripts/link-and-build.sh rows.tsv            # dry-run: تحقق بس
#   sh scripts/link-and-build.sh rows.tsv --apply    # يكتب + build-series
#
# rows.tsv: series <TAB> episode <TAB> sha <TAB> size
# النشر مش هنا — الدفعات بتتنشر مع بعضها.
set -u
cd "$(dirname "$0")/.." || exit 1
FILE="${1:-}"
[ -z "$FILE" ] && { echo "usage: sh scripts/link-and-build.sh rows.tsv [--apply]"; exit 2; }

node scripts/link-video-shas.mjs --file "$FILE" ${2:-} || exit 1
[ "${2:-}" = "--apply" ] || { echo "dry-run — مفيش كتابة، ومفيش build-series"; exit 0; }

echo "=== build-series"
node scripts/build-series.mjs | tail -2 || exit 1

echo "=== الـsha اللي بقى في series.ts"
awk -F'\t' 'NR>1 && $1!="series"{print $1"-e"$2" "$3}' "$FILE" | while read -r ep sha; do
  got=$(grep -o "majra-${ep}-[0-9a-f]\{8\}\.mp4" src/data/series.ts 2>/dev/null | head -1)
  [ -z "$got" ] && got=$(grep -o "${ep}-[0-9a-f]\{8\}\.mp4" src/data/series.ts 2>/dev/null | head -1)
  case "$got" in
    *"$sha"*) echo "OK   $ep  $got" ;;
    *)        echo "FAIL $ep  متوقع $sha · موجود ${got:-مفيش}" ;;
  esac
done

# build-series بيبصم head_sha جوه ملفين بوابة (docs/gate-status.json وpublic/data/encyclopedia-gate.json).
# البصمة بتبقى قديمة في نفس اللحظة، فبنرجّعهم عشان كوميت الأصل يفضل نضيف.
git checkout -- docs/gate-status.json public/data/encyclopedia-gate.json 2>/dev/null || true
