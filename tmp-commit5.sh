#!/bin/bash
cd /downloads/majra-platform || exit 1
git add -A
git -c user.name=majra-bot -c user.email=bot@majra.local commit -q -m "صفحات الموسوعة: فهرس المجلدات + فهرس الفصول + صفحة الفصل (بطاقة لكل وحدة، source_ref مش بيوصل)"
echo -n "head="; git rev-parse --short HEAD
TOKEN=$(cat /home/sandbox/.vault/github-write-token-fine-grained-d25dfc/password)
git push -q "https://x-access-token:${TOKEN}@github.com/fareedperfumes-eg/majra-platform.git" main
echo "PUSH=$?"
echo -n "chapter_pages="; ls out/encyclopedia/v*/ch*/index.html out/encyclopedia/v*/apx*/index.html 2>/dev/null | wc -l
echo -n "volume_pages="; ls out/encyclopedia/v*/index.html 2>/dev/null | wc -l
