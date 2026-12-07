#!/bin/bash
cd /downloads/majra-platform || exit 1
git add -A
git -c user.name=majra-bot -c user.email=bot@majra.local commit -q -m "مولّد الموسوعة: 8 مجلدات · 134 فصل · 10656 بطاقة (source_ref للأدمن بس)"
echo -n "head="; git rev-parse --short HEAD
TOKEN=$(cat /home/sandbox/.vault/github-write-token-fine-grained-d25dfc/password)
git push -q "https://x-access-token:${TOKEN}@github.com/fareedperfumes-eg/majra-platform.git" main
echo "PUSH=$?"
