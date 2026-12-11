#!/bin/bash
# Render Khargosh in 300-frame chunks (resumable): out/k_<n>.mp4
cd "$(dirname "$0")/.."
export REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
TOTAL=$1; CH=300
for ((n=0; n*CH<TOTAL; n++)); do
  [ -s out/k_$n.mp4 ] && grep -q "chunk $n ok" out/k.log 2>/dev/null && continue
  a=$((n*CH)); b=$((a+CH-1)); [ $b -ge $TOTAL ] && b=$((TOTAL-1))
  for try in 1 2 3; do
    npx remotion render src/index.ts Khargosh out/k_$n.mp4 --frames=$a-$b --gl=swangle --concurrency=4 --crf=14 --muted --browser-executable=$REMOTION_BROWSER --timeout=240000 > out/k_render_$n.log 2>&1 && break
  done
  echo "chunk $n ok $(date +%H:%M:%S)" >> out/k.log
done
echo ALLDONE >> out/k.log
