"""VO + sad piano bed + low drone + SFX -> out/mix.wav (-14 LUFS)."""
import os, subprocess
ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
W = os.path.expanduser("~/.claude/workspace/assets")
G, K = W + "/sfx/generated", W + "/sfx/kenney/impact"
D = 65.6
cues = []
def c(t, f, v): cues.append((t, f if f.startswith("/") else f"{G}/{f}.wav", v))
def k(t, n, v): c(t, f"{K}/{n}.ogg", v)
for t in [3.0, 6.6, 8.3, 11.9, 18.1, 23.3, 26.5, 28.3, 32.6, 35.4, 38.5, 42.9, 48.0, 49.0, 50.8, 60.2]: c(t - 0.05, "whoosh-soft", 0.3)
c(0.15, "boom-hit", 0.5); c(0.2, "whoosh-deep", 0.4)
c(6.58, "pop", 0.3); k(7.26, "impact_punch_heavy_000", 0.4); c(8.34, "boom-hit", 0.35); c(9.1, "pop", 0.25)
c(11.95, "whoosh-fast", 0.35); c(13.0, "whoosh-soft", 0.25); c(14.08, "whoosh-deep", 0.3); c(16.22, "pop", 0.3); c(17.04, "pop", 0.3)
c(18.6, "camera-shutter", 0.3); k(19.92, "impact_punch_heavy_001", 0.6); c(21.26, "boom-hit", 0.3); c(23.54, "sparkle", 0.3)
k(26.76, "impact_punch_heavy_002", 0.6)
for i in range(12): k(27.9 + i * 0.12, "impact_wood_light_00%d" % (i % 5), 0.3)
c(30.38, "boom-hit", 0.45); c(31.64, "glitch", 0.25); c(34.1, "ding", 0.3)
c(35.6, "whoosh-fast", 0.4); k(36.9, "impact_wood_heavy_000", 0.6); c(36.95, "boom-hit", 0.4)
for i in range(12): c(39.38 + i * 0.12, "click", 0.2)
c(41.4, "boom-hit", 0.35)
for t in [43.86, 44.16, 45.2, 45.45, 46.46, 46.66, 46.86]: c(t, "pop", 0.28)
for i in range(7): c(47.44 + i * 0.1, "click", 0.2)
k(49.26, "impact_wood_heavy_001", 0.9); k(49.28, "impact_wood_heavy_003", 0.6); c(49.3, "boom-hit", 0.5)
c(50.96, "camera-shutter", 0.35); c(52.74, "whoosh-fast", 0.3); c(57.8, "riser", 0.35)
c(60.34, "boom-hit", 0.7); c(60.36, "whoosh-deep", 0.4); c(62.04, "sparkle", 0.35)
O = ROOT + "/out"
drone = O + "/drone.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "aevalsrc='0.25*sin(2*PI*55*t)+0.18*sin(2*PI*82.4*t)+0.08*sin(2*PI*110*t)':s=48000", "-af", "tremolo=f=0.2:d=0.4,lowpass=f=400", "-t", str(D), "-ac", "2", drone], check=True)
args = ["ffmpeg", "-v", "error", "-y", "-i", ROOT + "/public/vo.mp3", "-stream_loop", "-1", "-i", W + "/music/generated/sad-piano-70bpm.mp3", "-i", drone]
for _, f, _ in cues: args += ["-i", f]
fl = ["[0:a]aresample=48000,apad,atrim=0:%.2f[vo]" % D,
      "[1:a]aresample=48000,atrim=0:%.2f,volume=0.11,afade=t=in:d=1,afade=t=out:st=%.2f:d=1.5[bed]" % (D, D - 1.5),
      "[2:a]aresample=48000,volume=0.22,afade=t=in:d=2,afade=t=out:st=%.2f:d=2[dr]" % (D - 2)]
names = []
for i, (t, _, v) in enumerate(cues):
    ms = int(max(0, t) * 1000); fl.append(f"[{i+3}:a]aresample=48000,aformat=channel_layouts=stereo,volume={v},adelay={ms}|{ms}[s{i}]"); names.append(f"[s{i}]")
fl.append("[bed][dr]" + "".join(names) + f"amix=inputs={len(names)+2}:normalize=0:duration=longest[fx]")
fl.append("[vo][fx]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
args += ["-filter_complex", ";".join(fl), "-map", "[out]", "-t", str(D), "-ar", "48000", O + "/mix.wav"]
subprocess.run(args, check=True); print("mix ok", len(cues))
