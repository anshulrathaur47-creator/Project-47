#!/bin/bash
# chunked render: out/c_N.mp4 (50 frames each), log out/r.log, ends with ALLDONE
cd "$(dirname "$0")/.."
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
for n in 0 1 2; do s=$((n*50)); e=$((s+49)); [ -f out/c_$n.mp4 ] && continue
  for try in 1 2 3; do npx remotion render src/index.ts Gate out/c_$n.mp4 --frames=$s-$e --gl=swangle --browser-executable=$B --concurrency=2 --timeout=240000 --crf=16 > out/c_$n.log 2>&1 && break; done
  echo "chunk $n $(date +%T)" >> out/r.log; done
echo ALLDONE >> out/r.log
