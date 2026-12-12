"""Mix the VO + music bed + SFX cues for the delimitation reel (cue times follow src/Seats3D.tsx).
Usage: python3 tools/mix.py  ->  out/mix.wav
"""
import os, subprocess

ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
SFX = os.path.expanduser("~/.claude/workspace/assets/sfx/generated")
BED = os.path.expanduser("~/.claude/workspace/assets/music/generated/masti-upbeat-120bpm.mp3")
D = 96.6

cues = []  # (time, file, volume)
def c(t, f, v, d=0): cues.append((max(0.0, t), f"{SFX}/{f}.wav", v, d))

# hook: hall fills with 543 seats, grows to 824
c(0.0, "whoosh-deep", 0.5)
for i in range(8): c(0.08 + i * 0.18, "click", 0.18)
c(0.8, "pop", 0.4); c(1.68, "boom-hit", 0.5)
c(2.6, "riser", 0.35)
for i in range(10): c(3.1 + i * 0.1, "click", 0.2)
c(4.1, "boom-hit", 0.55); c(4.1, "sparkle", 0.35); c(4.4, "pop", 0.35)
# cuts between hall and map
for t in (4.95, 7.95, 15.82, 70.7, 75.45, 91.9): c(t - 0.18, "whip-pan", 0.45); c(t, "camera-shutter", 0.18)
c(5.1, "whoosh-soft", 0.4); c(5.3, "pop", 0.4)  # host + brand
# date, bills, passed
c(8.06, "pop", 0.45); c(10.18, "pop", 0.35)
c(10.8, "whoosh-fast", 0.4); c(13.4, "whoosh-fast", 0.4)
c(15.02, "boom-hit", 0.5); c(15.17, "boom-hit", 0.35); c(15.05, "ding", 0.35)
# not a law yet
c(15.95, "pop", 0.4); c(17.32, "boom-hit", 0.5); c(17.34, "glitch", 0.25)
for i in range(14): c(19.78 + i * 0.09, "click", 0.2)
c(21.56, "pop", 0.35); c(22.26, "whoosh-soft", 0.4); c(22.5, "typing", 0.25, 0.9); c(23.32, "punch-hit", 0.45)
# proposal
c(24.32, "camera-shutter", 0.35)
c(26.96, "pop", 0.35)
for i in range(10): c(27.3 + i * 0.1, "click", 0.16)  # towers rising
c(27.4, "riser", 0.3); c(29.86, "boom-hit", 0.6); c(29.9, "sparkle", 0.35)
c(31.62, "whoosh-fast", 0.35); c(33.02, "pop", 0.4); c(34.2, "glitch", 0.2); c(34.2, "wind-loop", 0.14, 1.6); c(34.22, "punch-hit", 0.4)
c(35.28, "swoosh-reverse", 0.35)
# state dives
turns = [(37.52, 38.1, 39.1), (41.18, 41.96, 43.0), (44.12, 44.96, 45.74), (47.64, 48.28, 49.02), (49.88, 50.44, 51.16),
         (53.04, 53.88, 54.74), (55.72, 56.22, 57.0), (58.04, 58.48, 59.24), (61.34, 63.38, 64.1), (65.78, 66.1, 66.82), (67.72, 68.12, 68.76)]
for t, ta, tb in turns:
    c(t - 0.3, "whoosh-fast", 0.42); c(t, "pop", 0.35); c(ta, "click", 0.3)
    for i in range(5): c(tb - 0.05 + i * 0.09, "click", 0.18)
    c(tb + 0.45, "ding", 0.32); c(tb, "boom-hit", 0.3)
c(62.24, "whoosh-fast", 0.35); c(62.78, "pop", 0.4)
c(69.8, "whoosh-deep", 0.4); c(70.0, "sparkle", 0.3)
# women 33%
c(72.2, "boom-hit", 0.5); c(72.25, "sparkle", 0.4); c(73.44, "pop", 0.4); c(74.14, "punch-hit", 0.35)
# government view
c(75.6, "pop", 0.4); c(77.92, "pop", 0.4); c(78.32, "whoosh-soft", 0.35); c(79.12, "whoosh-soft", 0.35)
c(80.38, "pop", 0.35); c(80.9, "ding", 0.45); c(80.9, "boom-hit", 0.4)
# concern
c(82.3, "glitch", 0.3); c(82.32, "pop", 0.35); c(84.92, "punch-hit", 0.5)
c(85.98, "whoosh-soft", 0.35); c(87.2, "punch-hit", 0.3); c(88.3, "riser", 0.3); c(90.78, "boom-hit", 0.55); c(90.8, "glitch", 0.2)
# Rajya Sabha balance
for i in range(6): c(92.3 + i * 0.1, "click", 0.18)
c(92.8, "pop", 0.35); c(93.0, "downlifter", 0.35); c(93.72, "punch-hit", 0.5)
c(94.6, "whoosh-soft", 0.4); c(94.75, "sparkle", 0.45)

vo = ROOT + "/public/vo.mp3"
args = ["ffmpeg", "-v", "error", "-y", "-i", vo, "-stream_loop", "-1", "-i", BED]
for _, f, _, _ in cues: args += ["-i", f]
fl = ["[0:a]aresample=48000,apad,atrim=0:%.2f[vo]" % D,
      "[1:a]aresample=48000,atrim=0:%.2f,volume=0.12,afade=t=in:d=0.6,afade=t=out:st=%.2f:d=1.5[bed]" % (D, D - 1.5)]
names = []
for k, (t, _, v, d) in enumerate(cues):
    ms = int(t * 1000)
    cut = f"atrim=0:{d},afade=t=out:st={max(0, d - 0.4)}:d=0.4," if d else ""
    fl.append(f"[{k+2}:a]aresample=48000,{cut}volume={v},adelay={ms}|{ms}[s{k}]"); names.append(f"[s{k}]")
fl.append("[bed]" + "".join(names) + f"amix=inputs={len(names)+1}:normalize=0:duration=longest[fx]")
fl.append("[vo][fx]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
os.makedirs(ROOT + "/out", exist_ok=True)
args += ["-filter_complex", ";".join(fl), "-map", "[out]", "-t", str(D), "-ar", "48000", ROOT + "/out/mix.wav"]
subprocess.run(args, check=True)
print("out/mix.wav", len(cues), "cues")
