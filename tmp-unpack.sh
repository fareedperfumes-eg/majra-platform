#!/bin/bash
set -u
cd /downloads || exit 1
mkdir -p /downloads/ency
cd /downloads/ency || exit 1
declare -A Z=(
 [1]=/downloads/encyclopedia_v1_package-c97a8207.zip
 [2]=/downloads/encyclopedia_v2_package-3aec18a7.zip
 [3]=/downloads/encyclopedia_v3_package-805b8686.zip
 [4]=/downloads/encyclopedia_v4_package-853092a9.zip
 [5]=/downloads/encyclopedia_v5_package-0816e155.zip
 [6]=/downloads/encyclopedia_v6_package-58c4e7f8.zip
 [7]=/downloads/encyclopedia_v7_package-f9230546.zip
 [8]=/downloads/encyclopedia_v8_package-63943bbd.zip
)
for k in 1 2 3 4 5 6 7 8; do
  rm -rf "v$k"
  mkdir -p "v$k"
  unzip -q "${Z[$k]}" -d "v$k" || echo "unzip failed v$k"
  n=$(find "v$k" -name '*.json' | wc -l)
  svg=$(find "v$k" -name '*.svg' | wc -l)
  echo "v$k: json=$n svg=$svg"
done
echo "=== v1 tree ==="
find v1 -maxdepth 2 | head -30
echo "=== v1 manifest head ==="
find v1 -name manifest.json -exec head -c 1200 {} \;
