#!/usr/bin/env bash
# يزامن out/ إلى .deploy (بحذف المخلفات) ويدفع gh-pages.
set -eu
cd "$(dirname "$0")/.."
rsync -a --delete --exclude '.git' out/ .deploy/
cd .deploy
git add -A
git commit -q -m "deploy: $(date -u +%Y-%m-%dT%H:%M:%SZ)" || echo "لا تغيير للنشر"
git push -q --force "https://x-access-token:${GITHUB_TOKEN}@github.com/fareedperfumes-eg/majra-platform.git" gh-pages
echo "✓ gh-pages $(git rev-parse --short HEAD)"
