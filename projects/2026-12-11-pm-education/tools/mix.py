"""VO + lofi bed + low drone + SFX -> out/mix.wav (-14 LUFS)."""
import os, subprocess
ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
W = os.path.expanduser("~/.claude/workspace/assets")
G, K = W + "/sfx/generated", W + "/sfx/kenney/impact"
D = 101.9
cues = []
def c(t, f, v): cues.append((t, f if f.startswith("/") else f"{G}/{f}.wav", v))
def k(t, n, v): c(t, f"{K}/{n}.ogg", v)
# PM station starts (from src/PMEdu.tsx) and certificate times
T0 = [24.37, 30.58, 33.82, 39.86, 44.48, 50.98, 56.1, 60.4, 67.04, 70.84, 73.9, 80.34, 90.2]
CT = [18.4, 21.5, 26.4, 27.66, 32.36, 36.56, 37.12, 38.42, 41.78, 42.7, 46.46, 47.6, 53.34, 54.1, 55.12, 58.92, 65.24, 66.06, 69.36, 72.46, 72.98, 76.3, 77.96, 82.32, 85.54, 87.92, 94.9, 96.94]
for t in T0: c(t - 0.3, "whoosh-fast", 0.32)
for t in CT: c(t - 0.2, "whoosh-soft", 0.18); c(t + 0.05, "pop", 0.3)
c(0.2, "whoosh-deep", 0.35); c(1.2, "boom-hit", 0.35); c(6.14, "sparkle", 0.3); c(8.34, "camera-shutter", 0.3)
k(10.2, "impact_punch_heavy_000", 0.5); c(14.0, "riser", 0.25); c(15.6, "whoosh-deep", 0.4); c(99.7, "whoosh-deep", 0.35); c(100.0, "sparkle", 0.3)
O = ROOT + "/out"
drone = O + "/drone.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "aevalsrc='0.25*sin(2*PI*55*t)+0.18*sin(2*PI*82.4*t)+0.08*sin(2*PI*110*t)':s=48000", "-af", "tremolo=f=0.2:d=0.4,lowpass=f=400", "-t", str(D), "-ac", "2", drone], check=True)
args = ["ffmpeg", "-v", "error", "-y", "-i", ROOT + "/public/vo.mp3", "-stream_loop", "-1", "-i", W + "/music/generated/lofi-chill-82bpm.mp3", "-i", drone]
for _, f, _ in cues: args += ["-i", f]
fl = ["[0:a]aresample=48000,apad,atrim=0:%.2f[vo]" % D,
      "[1:a]aresample=48000,atrim=0:%.2f,volume=0.13,afade=t=in:d=1,afade=t=out:st=%.2f:d=1.5[bed]" % (D, D - 1.5),
      "[2:a]aresample=48000,volume=0.08,afade=t=in:d=2,afade=t=out:st=%.2f:d=2[dr]" % (D - 2)]
names = []
for i, (t, _, v) in enumerate(cues):
    ms = int(max(0, t) * 1000); fl.append(f"[{i+3}:a]aresample=48000,aformat=channel_layouts=stereo,volume={v},adelay={ms}|{ms}[s{i}]"); names.append(f"[s{i}]")
fl.append("[bed][dr]" + "".join(names) + f"amix=inputs={len(names)+2}:normalize=0:duration=longest[fx]")
fl.append("[vo][fx]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
args += ["-filter_complex", ";".join(fl), "-map", "[out]", "-t", str(D), "-ar", "48000", O + "/mix.wav"]
subprocess.run(args, check=True); print("mix ok", len(cues))
