#!/bin/bash
# usage: stills2.sh <comp> <prefix> frames...   (2 at a time, failed ones retried one by one)
comp=$1; pre=$2; shift 2
export REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
one() { npx remotion still src/index.ts $comp out/${pre}_$1.png --frame=$1 --gl=swangle --browser-executable=$REMOTION_BROWSER >/dev/null 2>&1; }
n=0
for f in "$@"; do one $f & n=$((n+1)); if [ $((n % 2)) -eq 0 ]; then wait; fi; done
wait
for f in "$@"; do [ -f out/${pre}_$f.png ] || one $f || echo "fail $f"; done
