#!/usr/bin/env python3
"""Code-made audio for the Dark Patterns reel (all original, copyright-free).
Writes public/sfx/{scratch,tick,tock,dtmf1,dtmf9,dtmf5,ring,buzz,stamp,success,notif}.wav and public/music/jago_bed.mp3.
Bed: 0-7.55 s tense 120 bpm pulse (bass 16ths, kick, dissonant pad, opening filter) -> record scratch made from the bed
itself -> near-silence (freeze) -> at DROP the generated masti-upbeat track (assets/music/generated) comes in, fades out at the end."""
import os, subprocess, numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 44100
KEN = os.path.expanduser("~/.claude/workspace/assets/sfx/kenney")
UP = os.path.join(HERE, "public/music/upbeat.mp3")
DUR, SCRATCH, DROP = 29.8, 7.55, 10.76


def t_(d): return np.arange(int(d * SR)) / SR
def save(name, x, sr=SR): sf.write(os.path.join(HERE, "public/sfx", name + ".wav"), np.clip(x, -1, 1).astype(np.float32), sr)
def load(path):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(raw, np.float32).copy()
def lp(x, fc):  # one-pole low-pass, fc may be an array
    a = np.exp(-2 * np.pi * np.asarray(fc) / SR) * np.ones_like(x)
    y = np.zeros_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a[i]) * x[i] + a[i] * s; y[i] = s
    return y
def env(n, a=0.003, r=0.08):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / r)

# ---------------------------------------------------------------- sfx
def dtmf(lo, hi, d=0.16):
    t = t_(d); e = np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.01)
    return 0.35 * e * (np.sin(2 * np.pi * lo * t) + np.sin(2 * np.pi * hi * t))
save("dtmf1", dtmf(697, 1209)); save("dtmf9", dtmf(852, 1477)); save("dtmf5", dtmf(770, 1336))
t = t_(1.0); ring = 0.25 * (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * np.minimum(1, t / 0.01) * np.minimum(1, (1.0 - t) / 0.05)
save("ring", ring)
# clock tick / tock: short filtered clicks
rng = np.random.default_rng(7)
def click(f, d=0.05, r=0.008):
    t = t_(d); n = rng.standard_normal(len(t))
    return (0.6 * np.sin(2 * np.pi * f * t) + 0.4 * n) * env(len(t), 0.0005, r)
save("tick", 0.8 * click(3200)); save("tock", 0.8 * click(2100))
# buzz (error) and notification
t = t_(0.42); bz = 0.35 * np.sign(np.sin(2 * np.pi * 110 * t)) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * t)) * np.minimum(1, t / 0.01) * np.minimum(1, (0.42 - t) / 0.06)
save("buzz", lp(bz, 2200))
t = t_(0.5); notif = 0.4 * (np.sin(2 * np.pi * 1318.5 * t) * env(len(t), 0.002, 0.12) + np.concatenate([np.zeros(int(0.09 * SR)), (np.sin(2 * np.pi * 1760 * t) * env(len(t), 0.002, 0.16))[: len(t) - int(0.09 * SR)]]))
save("notif", notif)
# stamp thud: Kenney wood impact + a low sine thump
wood = load(os.path.join(KEN, "impact/impact_wood_heavy_000.ogg"))
t = t_(0.5); thump = 0.9 * np.sin(2 * np.pi * (60 + 80 * np.exp(-t / 0.03)) * t) * env(len(t), 0.001, 0.12)
st = np.zeros(len(t)); st[: len(wood)] += 0.9 * wood[: len(t)] / (np.abs(wood).max() + 1e-6); st += thump
save("stamp", st / np.abs(st).max() * 0.9)
# success chime (two notes up)
t = t_(0.7); su = 0.3 * (np.sin(2 * np.pi * 1046.5 * t) * env(len(t), 0.003, 0.15)); i0 = int(0.1 * SR)
su[i0:] += 0.3 * np.sin(2 * np.pi * 1568 * t[: len(t) - i0]) * env(len(t) - i0, 0.003, 0.25)
save("success", su)

# ---------------------------------------------------------------- tense bed (0 .. SCRATCH)
N = int(DUR * SR); bed = np.zeros(N)
t = t_(SCRATCH); n = len(t)
beat = 0.5
bass = np.zeros(n)
for k in range(int(SCRATCH / 0.125)):
    i = int(k * 0.125 * SR); m = min(n - i, int(0.12 * SR)); tt = np.arange(m) / SR
    f = 55 if (k // 16) % 2 == 0 else 58.27  # A1 / Bb1, two-bar dread
    saw = 2 * ((f * tt) % 1) - 1 + 0.5 * (2 * ((2 * f * tt) % 1) - 1)
    bass[i:i + m] += (0.9 if k % 4 == 0 else 0.55) * saw * env(m, 0.002, 0.07)
bass = lp(bass, 180 + 1400 * (t / SCRATCH) ** 2)  # filter opens = rising tension
kick = np.zeros(n)
for k in range(int(SCRATCH / beat)):
    i = int(k * beat * SR); m = min(n - i, int(0.3 * SR)); tt = np.arange(m) / SR
    kick[i:i + m] += np.sin(2 * np.pi * (48 + 110 * np.exp(-tt / 0.025)) * tt) * env(m, 0.001, 0.11)
pad = sum(np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.3 * t)) for f in (440, 466.16, 659.25)) / 3
pad *= 0.18 * np.minimum(1, t / 1.5) * (0.6 + 0.4 * t / SCRATCH)
hats = rng.standard_normal(n) * 0
for k in range(int(SCRATCH / 0.25)):
    i = int((k * 0.25 + 0.125) * SR); m = min(n - i, int(0.04 * SR))
    if m > 0: hats[i:i + m] += rng.standard_normal(m) * env(m, 0.0005, 0.012) * 0.25
hats = hats - lp(hats, 5000)
tense = 0.55 * bass + 0.8 * kick + pad + hats
tense /= np.abs(tense).max(); tense *= 0.8
bed[:n] = tense * 0.8
# record scratch: re-read the last 0.6 s of the bed with a wild playback-rate curve (forward-back-forward), then stop
src = np.concatenate([tense[-int(0.8 * SR):], np.zeros(int(0.2 * SR))]) * 0.8
d = 0.42; tt = t_(d)
rate = np.interp(tt, [0, 0.05, 0.12, 0.2, 0.27, 0.34, 0.42], [1.0, 2.8, -2.6, 2.4, -1.8, 0.4, 0.0])
pos = int(0.4 * SR) + np.cumsum(rate)  # sample index into src
pos = np.clip(pos, 0, len(src) - 2)
i0 = pos.astype(int); fr = pos - i0
scr = (src[i0] * (1 - fr) + src[i0 + 1] * fr)
scr += 0.25 * lp(rng.standard_normal(len(tt)), 3000) * np.abs(rate) / 3  # vinyl friction noise
scr *= np.minimum(1, (d - tt) / 0.03)
a = int(SCRATCH * SR); bed[a - int(0.01 * SR):a] *= np.linspace(1, 0, int(0.01 * SR))
bed[a:a + len(scr)] = scr * 1.3
save("scratch", scr * 1.4 / max(1e-6, np.abs(scr).max()))
# freeze: a quiet low drone until the drop
a, b = int((SCRATCH + 0.5) * SR), int(DROP * SR); tt = np.arange(b - a) / SR
bed[a:b] += 0.06 * np.sin(2 * np.pi * 55 * tt) * np.minimum(1, tt / 0.6) * np.minimum(1, (DROP - SCRATCH - 0.5 - tt) / 0.1)
# drop: the upbeat track
up = load(UP); up = up / np.abs(up).max() * 0.8
a = int(DROP * SR); m = min(N - a, len(up)); bed[a:a + m] += up[:m]
# fade out at the end
f0 = int((DUR - 0.9) * SR); bed[f0:] *= np.linspace(1, 0, N - f0) ** 1.5
wav = os.path.join(HERE, "audio", "jago_bed.wav"); sf.write(wav, bed.astype(np.float32), SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-b:a", "192k", os.path.join(HERE, "public/music/jago_bed.mp3")], check=True)
os.remove(wav)
print("ok")
