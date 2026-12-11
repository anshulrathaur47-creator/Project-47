#!/bin/bash
# usage: tools/stills.sh scale frame...   -> out/st/f<frame>.jpg + out/st/sheet.jpg
cd "$(dirname "$0")/.."
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
SC=$1; shift; mkdir -p out/st; L=()
for f in "$@"; do npx remotion still src/index.ts Khargosh out/st/f$f.jpg --frame=$f --gl=swangle --scale=$SC --browser-executable=$B --timeout=240000 > out/st/log_$f.txt 2>&1 || { echo FAIL $f; grep -m3 -i error out/st/log_$f.txt; }; L+=(out/st/f$f.jpg); done
python3 ~/.claude/workspace/tools/story3d/scripts/sheet.py out/st/sheet.jpg 6 "${L[@]}" > /dev/null
