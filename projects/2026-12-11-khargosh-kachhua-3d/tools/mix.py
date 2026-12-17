"""VO + SFX -> out/mix.wav (-14 LUFS)."""
import os, subprocess
ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
W = os.path.expanduser("~/.claude/workspace/assets")
G = W + "/sfx/generated"
D = 2989 / 30
cues = []
def c(t, f, v): cues.append((t, f"{G}/{f}.wav", v))
c(9.9, "swoosh-reverse", 0.5); c(8.7, "pop", 0.25)
c(16.68, "heartbeat", 0.0)  # placeholder (silent)
c(22.9, "sparkle", 0.3); c(24.55, "ding", 0.25)
c(27.6, "whoosh-deep", 0.4); c(27.85, "whip-pan", 0.35); c(30.1, "pop", 0.3)
c(37.05, "sparkle", 0.3); c(39.65, "ding", 0.25)
c(43.14, "pop", 0.35); c(44.2, "whoosh-fast", 0.45); c(44.6, "whip-pan", 0.3)
c(50.2, "whoosh-soft", 0.25); c(59.6, "downlifter", 0.25)
c(65.66, "heartbeat", 0.35); c(66.7, "heartbeat", 0.3)
c(73.2, "boom-hit", 0.3); c(74.4, "sparkle", 0.3)
c(79.5, "whoosh-soft", 0.25); c(84.0, "ding", 0.2); c(88.45, "sparkle", 0.35); c(95.1, "riser", 0.2)
cues = [q for q in cues if q[2] > 0]
O = ROOT + "/out"
args = ["ffmpeg", "-v", "error", "-y", "-i", ROOT + "/public/audio.mp3"]
for _, f, _ in cues: args += ["-i", f]
fl = ["[0:a]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:%.2f[vo]" % D]
names = []
for i, (t, _, v) in enumerate(cues):
    ms = int(t * 1000); fl.append(f"[{i+1}:a]aresample=48000,aformat=channel_layouts=stereo,volume={v},adelay={ms}|{ms}[s{i}]"); names.append(f"[s{i}]")
fl.append("[vo]" + "".join(names) + f"amix=inputs={len(names)+1}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
args += ["-filter_complex", ";".join(fl), "-map", "[out]", "-t", "%.2f" % D, "-ar", "48000", O + "/mix.wav"]
subprocess.run(args, check=True); print("mix ok", len(cues))
