#!/bin/bash
# usage: render.sh <total frames> <chunk numbers...>   (1500-frame silent chunks -> out/part_<n>.mp4)
total=$1; shift
export REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
for n in "$@"; do
  a=$((n*1500)); b=$((a+1499)); if [ $b -ge $total ]; then b=$((total-1)); fi
  rm -rf /tmp/remotion-webpack-bundle-* 2>/dev/null
  for try in 1 2 3; do
    npx remotion render src/index.ts ClaudeYT out/part_$n.mp4 --frames=$a-$b --gl=angle --concurrency=4 --muted --crf=18 --timeout=120000 > out/render_$n.log 2>&1 && break
  done
  echo "chunk $n exit $? $(date +%H:%M:%S)"
done
echo ALLDONE
