"""VO + sad-piano bed + fog wind + engine hum + SFX cues + synth siren/ECG beeps -> out/mix.wav (-14 LUFS)."""
import os, subprocess
ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
W = os.path.expanduser("~/.claude/workspace/assets")
G, K = W + "/sfx/generated", W + "/sfx/kenney/impact"
D, TI = 77.2, 42.3
cues = []
def c(t, f, v): cues.append((t, f if f.startswith("/") else f"{G}/{f}.wav", v))
def k(t, n, v): c(t, f"{K}/{n}.ogg", v)
for t in [4.3, 6.05, 11.25, 16.2, 20.25, 22.9, 27.55, 31.25, 35.3, 36.5, 43.45, 48.2, 54.6, 63.3, 69.1, 71.65]: c(t - 0.05, "whoosh-soft", 0.3)
c(0.75, "click", 0.3); c(1.6, "pop", 0.3); c(2.8, "pop", 0.35); c(3.0, "riser", 0.3)
c(4.3, "boom-hit", 0.6); c(4.32, "glitch", 0.25); c(4.75, "pop", 0.3)
c(6.2, "pop", 0.35); c(8.2, "click", 0.3); c(11.6, "click", 0.3); c(13.35, "pop", 0.3); c(14.85, "pop", 0.3)
c(16.3, "pop", 0.25); c(17.7, "pop", 0.3); c(18.2, "typing", 0.2); c(20.4, "pop", 0.35); c(21.3, "click", 0.3)
c(23.0, "pop", 0.3); c(24.7, "whoosh-fast", 0.3); c(27.6, "boom-hit", 0.3); c(29.35, "click", 0.3); c(30.1, "click", 0.3)
c(31.3, "boom-hit", 0.35); c(32.1, "pop", 0.3); c(33.3, "pop", 0.25)
c(35.38, "boom-hit", 0.55); c(35.4, "heartbeat", 0.5); c(36.6, "heartbeat", 0.45)
c(38.2, "riser", 0.4); c(38.95, "pop", 0.25); c(41.2, "pop", 0.25)
c(TI, "boom-hit", 0.9); k(TI, "impact_metal_heavy_000", 0.9); k(TI + 0.03, "impact_metal_heavy_002", 0.7); k(TI + 0.05, "impact_plate_heavy_001", 0.6); k(TI + 0.1, "impact_glass_medium_000", 0.4)
c(TI + 0.4, "downlifter", 0.35)
c(43.5, "camera-shutter", 0.3); c(44.0, "boom-hit", 0.35); k(44.45, "impact_metal_heavy_001", 0.5); c(46.8, "pop", 0.25)
k(49.0, "impact_metal_medium_000", 0.6); k(49.3, "impact_metal_medium_002", 0.45); c(49.05, "pop", 0.25)
c(51.25, "pop", 0.25); k(51.3, "impact_glass_light_000", 0.4)
k(52.45, "impact_glass_heavy_000", 0.8); k(52.5, "impact_glass_heavy_002", 0.6); k(52.65, "impact_glass_medium_001", 0.5); k(53.0, "impact_glass_light_002", 0.4); k(53.3, "impact_glass_light_003", 0.35)
c(54.9, "pop", 0.25); k(55.35, "impact_punch_heavy_000", 0.45); c(58.0, "heartbeat", 0.5); c(59.3, "heartbeat", 0.4); c(61.25, "pop", 0.3)
c(63.5, "click", 0.3); c(65.0, "pop", 0.3); c(67.3, "whoosh-fast", 0.3)
c(70.1, "ding", 0.4); c(70.15, "sparkle", 0.3)
c(72.0, "pop", 0.3); c(74.25, "pop", 0.3); c(76.5, "swoosh-reverse", 0.35)

O = ROOT + "/out"
def gen(name, src, dur):
    p = f"{O}/{name}.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", src, "-t", str(dur), "-ar", "48000", "-ac", "2", p], check=True); return p
siren = gen("siren", "aevalsrc='0.35*sin(2*PI*(700*t+300/(2*PI*0.55)*sin(2*PI*0.55*t)))':s=48000", 6.2)
hum = gen("hum", "anoisesrc=color=brown:a=0.5:r=48000,lowpass=f=140,highpass=f=35", TI + 0.2)
beep = gen("beep", "sine=f=1000:r=48000,volume=0.4,afade=t=out:st=0.08:d=0.06", 0.15)
c(63.3, siren, 0.22); c(0.0, hum, 0.35)
for i in range(3): c(70.35 + i * 0.75, beep, 0.25)

args = ["ffmpeg", "-v", "error", "-y", "-i", ROOT + "/public/vo.mp3", "-stream_loop", "-1", "-i", W + "/music/generated/sad-piano-70bpm.mp3", "-stream_loop", "-1", "-i", G + "/wind-loop.wav"]
for _, f, _ in cues: args += ["-i", f]
fl = ["[0:a]aresample=48000,apad,atrim=0:%.2f[vo]" % D,
      "[1:a]aresample=48000,atrim=0:%.2f,volume=0.09,afade=t=in:d=1,afade=t=out:st=%.2f:d=1.5[bed]" % (D, D - 1.5),
      "[2:a]aresample=48000,atrim=0:63.3,volume=0.16,afade=t=in:d=1,afade=t=out:st=61.5:d=1.8,apad,atrim=0:%.2f[wind]" % D]
names = []
for i, (t, _, v) in enumerate(cues):
    ms = int(max(0, t) * 1000); fl.append(f"[{i+3}:a]aresample=48000,aformat=channel_layouts=stereo,volume={v},adelay={ms}|{ms}[s{i}]"); names.append(f"[s{i}]")
fl.append("[bed][wind]" + "".join(names) + f"amix=inputs={len(names)+2}:normalize=0:duration=longest[fx]")
fl.append("[vo][fx]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[out]")
args += ["-filter_complex", ";".join(fl), "-map", "[out]", "-t", str(D), "-ar", "48000", O + "/mix.wav"]
subprocess.run(args, check=True)
print("out/mix.wav", len(cues), "cues")
