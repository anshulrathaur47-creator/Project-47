#!/usr/bin/env bash
# Generate the small Studio47 test fixtures (committed, < 6 MB total).
# Usage: bash fixtures/make-fixtures.sh            (from apps/studio47 or anywhere)
# Needs: ffmpeg, python3 (+numpy), node 22 (type stripping) for project.fixture.json.
# Sources (from the user's workspace, read-only):
#   assets/music/tobatoba_v2_vo.mp3 (+ .words.json, .txt), references/tobatoba_v2_script.txt,
#   exports/2026-12-15_tobatoba-3d_v2.mp4 (Pari close-up, frontal face).
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${S47_WORKSPACE:-$(cd "$HERE/../../.." && pwd)}"   # Project-47 checkout
VO="$ROOT/assets/music/tobatoba_v2_vo.mp3"
VOWORDS="$ROOT/assets/music/tobatoba_v2_vo.words.json"
SCRIPT="$ROOT/references/tobatoba_v2_script.txt"
FACESRC="$ROOT/exports/2026-12-15_tobatoba-3d_v2.mp4"
FF="ffmpeg -hide_banner -loglevel error -y"
cd "$HERE"
for f in "$VO" "$VOWORDS" "$SCRIPT" "$FACESRC"; do [ -f "$f" ] || { echo "missing source: $f" >&2; exit 1; }; done

echo "1/8 toba_vo_20s.wav (first 20 s, mono 16 kHz)"
$FF -i "$VO" -t 20 -ac 1 -ar 16000 -c:a pcm_s16le -map_metadata -1 -fflags +bitexact toba_vo_20s.wav

echo "2/8 toba_vo_20s.words.json + lyrics_toba.txt"
python3 - "$VOWORDS" "$SCRIPT" <<'PY'
import json, sys, re
words_src, script = sys.argv[1], sys.argv[2]
d = json.load(open(words_src, encoding='utf-8'))
LIMIT = 20.0
words, lines = [], []
for seg in d['segments']:
    seg_words = [w for w in seg.get('words', []) if w['end'] <= LIMIT + 1e-6]
    if not seg_words: continue
    norm = [{'w': w['word'].strip(), 't': round(w['start'], 3), 'e': round(w['end'], 3)} for w in seg_words if w['word'].strip()]
    words += norm
    lines.append(' '.join(w['w'] for w in norm))
json.dump(words, open('toba_vo_20s.words.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
# Script text (Roman Hinglish) for the same slice: whole sentences covered by the 20 s window.
txt = open(script, encoding='utf-8').read()
sentences = [s.strip() for s in re.split(r'(?<=[.?!])\s+', txt.replace('\n', ' ')) if s.strip()]
n_lines = len(lines)  # whisper segments ~ sentences in this script
roman = sentences[:n_lines]
with open('lyrics_toba.txt', 'w', encoding='utf-8') as f:
    f.write('# Toba Toba VO, 0-20 s. Devanagari lines (Whisper text, one per segment), then the matching script (Roman).\n')
    f.write('\n'.join(lines) + '\n\n')
    f.write('# script\n' + '\n'.join(roman) + '\n')
print(f'   {len(words)} words, {n_lines} lines, last word ends {words[-1]["e"]}s')
PY

echo "3/8 beat120.wav (8 s, 120 BPM, kick + hat, downbeat accent) + beat120.json"
python3 - <<'PY'
import numpy as np, wave, json
sr, dur, bpm = 44100, 8.0, 120
n = int(sr * dur); y = np.zeros(n)
beat = 60 / bpm
rng = np.random.default_rng(47)
def kick(gain):
    t = np.arange(int(0.25 * sr)) / sr
    f = 50 + 110 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / sr
    return gain * np.sin(ph) * np.exp(-t * 14)
def hat(gain):
    t = np.arange(int(0.05 * sr)) / sr
    noise = rng.standard_normal(len(t))
    noise = np.diff(np.concatenate([[0], noise]))  # crude high-pass
    return gain * noise * np.exp(-t * 90) * 0.35
beats, downs = [], []
for i in range(int(dur / beat)):
    t0 = i * beat; s = int(t0 * sr)
    down = i % 4 == 0
    k = kick(1.0 if down else 0.6); y[s:s + len(k)] += k[: n - s]
    beats.append(round(t0, 3)); (downs.append(round(t0, 3)) if down else None)
    sh = int((t0 + beat / 2) * sr)
    if sh < n: h = hat(0.5); y[sh:sh + len(h)] += h[: n - sh]
y = y / np.max(np.abs(y)) * 0.89
pcm = (y * 32767).astype('<i2')
with wave.open('beat120.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())
json.dump({'bpm': bpm, 'duration': dur, 'beats': beats, 'downbeats': downs, 'hats': [round(b + beat / 2, 3) for b in beats]}, open('beat120.json', 'w'), indent=1)
PY

echo "4/8 silence3.wav (speech-like bursts with 3 silent gaps of 0.6 s) + silence3.json"
python3 - <<'PY'
import numpy as np, wave, json
sr, dur = 16000, 6.0
gaps = [[1.2, 1.8], [2.9, 3.5], [4.4, 5.0]]
n = int(sr * dur); t = np.arange(n) / sr
f0 = 140 + 30 * np.sin(2 * np.pi * 0.7 * t)                 # wandering pitch
ph = 2 * np.pi * np.cumsum(f0) / sr
voice = sum(np.sin(k * ph) / k for k in range(1, 8))          # harmonic-rich "vowel"
syll = 0.55 + 0.45 * np.sin(2 * np.pi * 4.5 * t) ** 2          # ~4.5 Hz syllable rhythm
y = voice * syll
mask = np.ones(n)
for a, b in gaps: mask[int(a * sr):int(b * sr)] = 0
ramp = int(0.01 * sr)                                          # 10 ms ramps, no clicks
kern = np.ones(ramp) / ramp
mask = np.convolve(mask, kern, mode='same'); mask[mask < 1e-3] = 0
for a, b in gaps: mask[int(a * sr):int(b * sr)] = 0
y = y * mask
y = y / np.max(np.abs(y)) * 0.7
with wave.open('silence3.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((y * 32767).astype('<i2').tobytes())
json.dump({'duration': dur, 'sampleRate': sr, 'silences': gaps, 'minSilence': 0.5,
           'note': 'gaps are digital silence; speech bursts at 0-1.2, 1.8-2.9, 3.5-4.4, 5.0-6.0 s'}, open('silence3.json', 'w'), indent=1)
PY

echo "5/8 cuts.mp4 (5 s 640x360 30 fps, hard cuts at 1.0, 2.5, 4.0 s) + cuts.json"
$FF -f lavfi -i "testsrc2=s=640x360:r=30:d=1" \
    -f lavfi -i "smptebars=s=640x360:r=30:d=1.5" \
    -f lavfi -i "mandelbrot=s=640x360:r=30,trim=duration=1.5" \
    -f lavfi -i "color=c=0xE0457B:s=640x360:r=30:d=1,drawgrid=w=80:h=80:t=4:c=white@0.8" \
    -f lavfi -i "sine=f=440:sample_rate=48000:d=5" \
    -filter_complex "[0:v]setpts=PTS-STARTPTS,format=yuv420p[a];[1:v]setpts=PTS-STARTPTS,format=yuv420p[b];[2:v]setpts=PTS-STARTPTS,format=yuv420p[c];[3:v]setpts=PTS-STARTPTS,format=yuv420p[d];[a][b][c][d]concat=n=4:v=1:a=0[v];[4:a]volume=0.2[au]" \
    -map "[v]" -map "[au]" -c:v libx264 -preset veryfast -crf 28 -g 30 -pix_fmt yuv420p -c:a aac -b:a 64k -shortest -movflags +faststart cuts.mp4
echo '{"duration":5,"fps":30,"width":640,"height":360,"cuts":[1.0,2.5,4.0]}' > cuts.json

echo "6/8 black1s.mp4 (testsrc 0-2 s, black 2-3 s, bars 3-5 s) + black1s.json"
$FF -f lavfi -i "testsrc2=s=640x360:r=30:d=2" -f lavfi -i "color=c=black:s=640x360:r=30:d=1" -f lavfi -i "smptebars=s=640x360:r=30:d=2" \
    -f lavfi -i "sine=f=330:sample_rate=48000:d=5" \
    -filter_complex "[0:v]format=yuv420p[a];[1:v]format=yuv420p[b];[2:v]format=yuv420p[c];[a][b][c]concat=n=3:v=1:a=0[v];[3:a]volume=0.2[au]" \
    -map "[v]" -map "[au]" -c:v libx264 -preset veryfast -crf 28 -g 30 -pix_fmt yuv420p -c:a aac -b:a 64k -shortest -movflags +faststart black1s.mp4
echo '{"duration":5,"fps":30,"black":[[2.0,3.0]],"cuts":[2.0,3.0]}' > black1s.json

echo "7/8 face_16x9.mp4 (5 s 640x360, frontal face travelling left → right) + face.json"
# Pari close-up at 56-61 s of the Toba Toba 3D reel (1080x1920). Face box in the source ~ x 170-930, y 300-1060.
# Background = the same frame blurred to 16:9; face = 760x760 crop scaled to 240x240 sliding x 20 → 380.
$FF -ss 56.5 -t 5 -i "$FACESRC" -filter_complex \
  "[0:v]fps=30,split[a][b];[a]crop=1080:608:0:300,scale=640:360,boxblur=20:2,eq=brightness=-0.08[bg];[b]crop=760:760:160:300,scale=240:240[fg];[bg][fg]overlay=x='20+360*t/5':y=60:shortest=1,format=yuv420p" \
  -an -c:v libx264 -preset veryfast -crf 26 -g 30 -movflags +faststart -t 5 face_16x9.mp4
python3 - <<'PY'
import json
# Face occupies roughly the middle 60% of the 240 px overlay square (eyes ~ 40% down).
track = []
for i in range(0, 151, 15):
    t = i / 30; x0 = 20 + 360 * t / 5
    fx, fy, fw, fh = x0 + 0.2 * 240, 60 + 0.15 * 240, 0.6 * 240, 0.7 * 240
    track.append({'t': round(t, 3), 'box': {'x': round(fx / 640, 4), 'y': round(fy / 360, 4), 'w': round(fw / 640, 4), 'h': round(fh / 360, 4)}})
json.dump({'duration': 5, 'fps': 30, 'note': 'approximate face box (normalised), face moves left to right', 'faceTrack': track}, open('face.json', 'w'), indent=1)
PY

echo "8/8 project.fixture.json"
node "$HERE/build-project-fixture.ts"

du -ch *.wav *.mp4 *.json *.txt | tail -1
