#!/bin/bash
cd /downloads/majra-platform || exit 1
git add -A
git -c user.name=majra-bot -c user.email=bot@majra.local commit -q -m "fd-s1: أرقام صفحات غربية + e3 v2 + e4 v2 + e5 v2 (تغطية 197/470 · 147 حلقة)"
echo -n "head="; git rev-parse --short HEAD
TOKEN=$(cat /home/sandbox/.vault/github-write-token-fine-grained-d25dfc/password)
git push -q "https://x-access-token:${TOKEN}@github.com/fareedperfumes-eg/majra-platform.git" main
echo "PUSH=$?"
git log --oneline -1
