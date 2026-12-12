#!/bin/bash
# usage: tools/stills.sh <prefix> frames...   (uses ./build bundle, half-res stills, 3 in parallel)
pre=$1; shift
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
one() { npx remotion still build ${COMP:-SpecAd} out/${pre}_$1.png --frame=$1 --scale=0.5 --gl=swangle --browser-executable=$B >/dev/null 2>&1 || echo "fail $1"; }
n=0
for f in "$@"; do one $f & n=$((n+1)); if [ $((n % 3)) -eq 0 ]; then wait; fi; done
wait
