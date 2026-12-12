"""Mix the VO + music bed + SFX cues for the map-ranking video, from public/plan.json.
Usage: python3 tools/mix.py  ->  out/mix.wav
"""
import json, os, subprocess

ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
SFX = os.path.expanduser("~/.claude/workspace/assets/sfx/generated")
BED = os.path.expanduser("~/.claude/workspace/assets/music/generated/masti-upbeat-120bpm.mp3")
plan = json.load(open(ROOT + "/public/plan.json"))
D = plan["duration"]

cues = []  # (time, file, volume)
def c(t, f, v): cues.append((max(0.0, t), f"{SFX}/{f}.wav", v))

h, I, O = plan["hook"], plan["intro"], plan["outro"]
c(0.0, "whoosh-deep", 0.5)
c(h["tQ"], "pop", 0.45); c(h["tQ"] + 0.35, "pop", 0.4)
c(h["tQ"], "sparkle", 0.35)
c(h["tX"], "boom-hit", 0.55)
for i in range(7): c(h["tX"] + 0.1 + i * 0.12, "click", 0.3)
c(I["tHost"], "whoosh-soft", 0.45); c(I["tHost"] + 0.2, "pop", 0.4)
c(I["tSource"], "camera-shutter", 0.35)
c(I["tTitle"], "whoosh-fast", 0.45)
for i in range(7): c(I["tTitle"] + 0.45 + i * 0.3, "click", 0.35)
for r in plan["ranks"]:
    if r["n"] == 1: c(r["tCard"] - 1.4, "riser", 0.35)
    c(r["tCard"], "whip-pan", 0.5)
    c(r["tCard"] + 0.08, "boom-hit", 0.5 if r["n"] > 1 else 0.7)
    c(r["tPerson"] - 0.05, "pop", 0.4)
    c(r["tName"] - 0.32, "whoosh-fast", 0.5)
    c(r["tName"] + 0.25, "pop", 0.45)
    c(r["tName"] + 0.9, "ding", 0.4)
    if r.get("t2"): c(r["t2"], "whoosh-soft", 0.45); c(r["t2"] + 0.3, "pop", 0.45)
    if r.get("winner"): c(r["tName"] + 0.9, "sparkle", 0.55)
c(O["t"], "whoosh-deep", 0.45)
c(O["tLight"], "boom-hit", 0.45); c(O["tLight"] + 0.15, "pop", 0.35); c(O["tLight"] + 0.45, "pop", 0.35)
c(O["tCount"], "boom-hit", 0.55); c(O["tCount"], "sparkle", 0.5)
c(O["tEnd"], "swoosh-reverse", 0.4)

vo = ROOT + "/public/vo.mp3"
args = ["ffmpeg", "-v", "error", "-y", "-i", vo, "-stream_loop", "-1", "-i", BED]
for _, f, _ in cues: args += ["-i", f]
fl = ["[0:a]aresample=48000,apad,atrim=0:%.2f[vo]" % D,
      "[1:a]aresample=48000,atrim=0:%.2f,volume=0.13,afade=t=in:d=0.6,afade=t=out:st=%.2f:d=1.2[bed]" % (D, D - 1.2)]
names = []
for k, (t, _, v) in enumerate(cues):
    ms = int(t * 1000)
    fl.append(f"[{k+2}:a]aresample=48000,volume={v},adelay={ms}|{ms}[s{k}]"); names.append(f"[s{k}]")
fl.append("[bed]" + "".join(names) + f"amix=inputs={len(names)+1}:normalize=0:duration=longest[fx]")
fl.append("[vo][fx]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
os.makedirs(ROOT + "/out", exist_ok=True)
args += ["-filter_complex", ";".join(fl), "-map", "[out]", "-t", str(D), "-ar", "48000", ROOT + "/out/mix.wav"]
subprocess.run(args, check=True)
print("out/mix.wav", len(cues), "cues")
