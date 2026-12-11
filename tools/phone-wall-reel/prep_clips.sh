#!/usr/bin/env bash
# Makes small looping proxies of earlier reels (360x640, muted, 6 s) and storyboard thumbnails, for the phone screens.
set -e
cd "$(dirname "$0")/../.."
OUT=tools/phone-wall-reel/public
i=0
for name in sheru-bhai-3d kaliya-3d bandar-dost-3d machhar-3d bhalu-dost-3d kulhadi-3d bagula-3d january-december-3d bhediya-3d chakki-3d magarmachh-3d kabootar-3d; do
  f=$(ls exports/*_${name}_v*.mp4 2>/dev/null | tail -1); [ -n "$f" ] || continue
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  s=$(python3 -c "print(round(float('$d')*0.42,2))")
  ffmpeg -v error -y -ss "$s" -t 6 -i "$f" -an -vf "scale=360:640,fps=30" -c:v libx264 -crf 26 -g 15 -pix_fmt yuv420p "$OUT/clips/c$i.mp4"
  for j in 0 1; do
    ts=$(python3 -c "print(round(float('$d')*(0.2+0.45*$j),2))")
    ffmpeg -v error -y -ss "$ts" -i "$f" -frames:v 1 -vf "scale=216:384" -q:v 4 "$OUT/thumbs/t$((i*2+j)).jpg"
  done
  echo "c$i <- $f"; i=$((i+1))
done
