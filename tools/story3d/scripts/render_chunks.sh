#!/bin/bash
# usage: render_chunks2.sh <project dir> <composition> <total frames> <chunk numbers...>  (750-frame chunks -> out/part_<n>.mp4)
dir=$1; comp=$2; total=$3; shift 3
cd "$dir"
mkdir -p out
export REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
for n in "$@"; do
  a=$((n*750)); b=$((a+749)); if [ $b -ge $total ]; then b=$((total-1)); fi
  for try in 1 2; do
    npx remotion render src/index.ts $comp out/part_$n.mp4 --frames=$a-$b --gl=swangle --concurrency=4 --browser-executable=$REMOTION_BROWSER --timeout=120000 > out/render_$n.log 2>&1 && break
  done
  echo "chunk $n exit $? $(date +%H:%M:%S)"
done
