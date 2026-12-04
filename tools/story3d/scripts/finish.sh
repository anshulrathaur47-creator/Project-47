#!/bin/bash
# usage: tools/story3d/scripts/finish.sh <project dir> <export name.mp4> <seconds>
# Joins out/part_*.mp4, muxes public/audio.mp3, encodes under GitHub's 100 MB limit, writes out/cs.jpg (contact sheet).
set -e
dir=$1; outname=$2; secs=$3
cd "$dir"
ls out/part_*.mp4 | sort -V | sed "s/^out\//file '/; s/$/'/" > out/list.txt
ffmpeg -v error -y -f concat -safe 0 -i out/list.txt -c copy out/silent.mp4
ffmpeg -v error -y -i out/silent.mp4 -i public/audio.mp3 -map 0:v -map 1:a -c:v libx264 -preset medium -crf 21 -maxrate 5.5M -bufsize 11M -pix_fmt yuv420p -c:a aac -b:a 192k -af apad -t $secs -movflags +faststart ../../exports/$outname
ffmpeg -v error -y -i ../../exports/$outname -vf "fps=1/4,scale=180:320,tile=12x2" -frames:v 1 out/cs.jpg
ls -la ../../exports/$outname; ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 ../../exports/$outname
rm -f out/part_*.mp4 out/silent.mp4
