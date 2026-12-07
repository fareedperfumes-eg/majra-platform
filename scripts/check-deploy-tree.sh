#!/usr/bin/env bash
# يتحقق أن كل ملف في out/ موجود في gh-pages، وأن أي ملف زيادة معلَن في docs/deploy-extras.txt
set -u
cd "$(dirname "$0")/.."
missing=$(comm -23 <(cd out && find . -type f | sed 's|^\./||' | sort) <(git -C .deploy ls-files | sort))
extra=$(comm -13 <(cd out && find . -type f | sed 's|^\./||' | sort) <(git -C .deploy ls-files | sort))
declared=$(sed "/^$/d" docs/deploy-extras.txt 2>/dev/null | sort)
echo "ملفات out: $(cd out && find . -type f | wc -l) · ملفات gh-pages: $(git -C .deploy ls-files | wc -l)"
if [ -n "$missing" ]; then echo "✗ ملفات من out مش في gh-pages:"; echo "$missing"; else echo "✓ مفيش ملف من out ضايع"; fi
if [ "$extra" = "$declared" ]; then echo "✓ الزيادة كلها معلَنة في docs/deploy-extras.txt"; else echo "✗ زيادة مش معلَنة:"; diff <(echo "$extra") <(echo "$declared") | head -20; fi
[ -z "$missing" ] && [ "$extra" = "$declared" ]
