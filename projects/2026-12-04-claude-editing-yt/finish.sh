#!/bin/bash
# usage: finish.sh <export name.mp4>   joins out/part_*.mp4, muxes public/audio.mp3, encodes under 100 MB (~820 kbps video)
set -e
out=../../exports/$1
ls out/part_*.mp4 | sort -V | sed "s/^out\//file '/; s/$/'/" > out/list.txt
ffmpeg -v error -y -f concat -safe 0 -i out/list.txt -c copy out/silent.mp4
secs=$(python3 -c "import json; print(json.load(open('src/timeline.json'))['total'])")
ffmpeg -v error -y -i out/silent.mp4 -i public/audio.mp3 -map 0:v -map 1:a -vf hqdn3d=1.5:1.5:6:6 -c:v libx264 -preset medium -b:v 820k -maxrate 1300k -bufsize 2600k -pix_fmt yuv420p -c:a aac -b:a 160k -t $secs -movflags +faststart $out
ls -la $out; ffprobe -v error -show_entries format=duration -of csv=p=0 $out
