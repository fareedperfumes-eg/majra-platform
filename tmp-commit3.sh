#!/bin/bash
cd /downloads/majra-platform || exit 1
git add -A
git -c user.name=majra-bot -c user.email=bot@majra.local commit -q -m "مولّد الموسوعة: فصل = ملف (public/data/encyclopedia) وفهرس 23K بدل ملف 3.6 ميجا"
echo -n "head="; git rev-parse --short HEAD
echo -n "index_size="; du -h src/data/encyclopedia.ts | cut -f1
echo -n "biggest_chapter="; ls -S public/data/encyclopedia/v*/[a-z]*.json | head -1 | xargs du -h | cut -f1
TOKEN=$(cat /home/sandbox/.vault/github-write-token-fine-grained-d25dfc/password)
git push -q "https://x-access-token:${TOKEN}@github.com/fareedperfumes-eg/majra-platform.git" main
echo "PUSH=$?"
