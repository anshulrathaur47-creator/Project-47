"""Soundtrack for the Santa & magic envelope short (v4): only the user's Jingle Bells track.
The track plays 0 -> 13.12 s, then repeats from 4.39 s (same musical spot) to its end, so the
video runs ~30.7 s. During the envelope moment (4.38-8.64 s) the same track is softened with a
low-pass + lower level ("music changes, softer, magical"), and opens up bright again for the globe.
Also writes the rustle.wav and chime.wav SFX. Run from the project folder.
"""
import numpy as np, soundfile as sf, librosa, os
from scipy.signal import butter, sosfiltfilt, fftconvolve
SR = 48000
tr, _ = librosa.load("v3/track.mp3", sr=SR, mono=False)
if tr.ndim == 1: tr = np.stack([tr, tr])
A, B, X = 13.12, 4.39, int(0.03 * SR)
s1 = tr[:, : int(A * SR) + X].copy(); s2 = tr[:, int(B * SR):].copy()
fade = np.linspace(0, 1, X)
s1[:, -X:] *= 1 - fade; s2[:, :X] *= fade
mix = np.concatenate([s1[:, :-X], s1[:, -X:] + s2[:, :X], s2[:, X:]], axis=1)
n = mix.shape[1]; t = np.arange(n) / SR
low = sosfiltfilt(butter(4, 900, fs=SR, output="sos"), mix, axis=1)
def ramp(a, b, d=0.35): return np.clip((t - a) / d, 0, 1) - np.clip((t - b) / d, 0, 1)
w = ramp(4.2, 8.45, 0.3)                       # 0 -> 1 -> 0 around the envelope moment
gain = 0.8 * (1 - np.clip((t - 4.0) / 0.4, 0, 1)) + 1.0 * np.clip((t - 4.0) / 0.4, 0, 1)  # intro a touch softer
out = (mix * (1 - w) + low * w * 0.75) * gain
out /= np.abs(out).max() / 0.95
os.makedirs("public/v4", exist_ok=True)
sf.write("public/v4/music.wav", out.T, SR)
print("music", round(n / SR, 2), "s")

# SFX: paper rustle and a soft magical chime
rng = np.random.default_rng(3)
def env(n, a, d):
    tt = np.arange(n) / SR; e = np.exp(-tt / d); k = int(a * SR)
    if k: e[:k] *= np.linspace(0, 1, k)
    return e
def bell(f, dur=2.4, amp=0.2):
    m = int(dur * SR); tt = np.arange(m) / SR
    return amp * sum(wt * np.sin(2 * np.pi * f * r * tt) * env(m, .003, d) for r, wt, d in [(1, 1, .9), (2.0, .5, .5), (3.01, .25, .3), (4.2, .15, .18)])
m = int(0.9 * SR); r = sosfiltfilt(butter(4, [1500, 7000], btype="band", fs=SR, output="sos"), rng.standard_normal(m)); am = np.zeros(m)
for k in range(7):
    c = int(rng.random() * m * 0.85); ww = int(0.05 * SR * (0.5 + rng.random())); seg = am[c:c + ww]; am[c:c + ww] += np.hanning(ww)[: len(seg)]
sf.write("public/v4/rustle.wav", (r * am * 0.5 / np.abs(r * am).max()).astype(np.float32), SR)
ch = np.zeros(int(3 * SR))
for k, nt in enumerate(["E6", "G#6", "B6", "E7", "G#7"]):
    f = librosa.note_to_hz(nt); b = bell(f); i = int(k * 0.07 * SR); ch[i:i + len(b)] += b[: len(ch) - i]
ir = rng.standard_normal(int(2.5 * SR)) * np.exp(-np.arange(int(2.5 * SR)) / SR / 0.5)
ch = 0.5 * ch + 0.5 * fftconvolve(ch, ir / np.sqrt((ir ** 2).sum()))[: len(ch)] * 0.6
sf.write("public/v4/chime.wav", (ch / np.abs(ch).max() * 0.8).astype(np.float32), SR)
