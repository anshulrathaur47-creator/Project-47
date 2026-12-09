"""Score for the simple Claude ad (v2), made in code. 120 bpm (half-time feel), F major, 21 s.
0-8 felt piano + soft pad (writer's block, filter opens 6-8) | 8 warm drop: kick, sub, shaker |
12 brand lift (impact, wider pad) | 16 final chord, drums out, ring-out + fade.
Usage: python3 tools/music2.py -> out/music2.wav
"""
import os
import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter

SR = 44100
BEAT = 0.5
DUR = 21.0
N = int(DUR * SR)
rng = np.random.default_rng(11)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "out")
L = np.zeros(N); R = np.zeros(N)


def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)


def lp(x, fc, o=2):
    b, a = butter(o, min(fc, SR * 0.45) / (SR / 2), "low"); return lfilter(b, a, x)


def hp(x, fc, o=2):
    b, a = butter(o, fc / (SR / 2), "high"); return lfilter(b, a, x)


def add(x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N: return
    k = min(len(x), N - i)
    L[i:i + k] += x[:k] * g * np.sqrt(0.5 * (1 - pan)) * 1.414
    R[i:i + k] += x[:k] * g * np.sqrt(0.5 * (1 + pan)) * 1.414


def piano(m, dur=2.5, vel=0.6):
    """soft felt piano: decaying partials, slight inharmonicity and detune, hammer thump"""
    n = int(dur * SR); t = np.arange(n) / SR; f = mtof(m)
    y = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        a = (1 / k ** 1.4) * np.exp(-t * (0.9 + 0.55 * k))
        y += a * (np.sin(2 * np.pi * fk * t) + 0.5 * np.sin(2 * np.pi * fk * 1.0015 * t + k))
    y += lp(rng.standard_normal(n), 900) * np.exp(-t / 0.012) * 0.25
    att = np.minimum(1, t / 0.004)
    rel = np.ones(n); r = int(0.25 * SR); rel[-r:] = np.linspace(1, 0, r)
    y = lp(y * att * rel, 1800 + 2600 * vel)
    return y * vel * 0.32


def reverb(x, wet=0.35, size=1.0):
    y = np.zeros_like(x)
    for d in (0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617):
        D = int(d * size * SR); a = np.zeros(D + 1); a[0] = 1; a[-1] = -0.84
        y += lfilter([1], a, x) / 6
    for d in (0.005, 0.0017):
        D = int(d * SR); b = np.zeros(D + 1); b[0] = -0.7; b[-1] = 1; a = np.zeros(D + 1); a[0] = 1; a[-1] = -0.7
        y = lfilter(b, a, y)
    return lp(y, 5000) * wet


# chords per 2 s bar: F, C/E, Dm7, Bbmaj7
CH = [[53, 57, 60, 64], [52, 55, 60, 67], [50, 57, 60, 65], [46, 53, 57, 62]]
BASS = [41, 40, 38, 34]

# piano: 0-8 sparse arpeggio, 8-16 chords + melody, 16 final chord
for bar in range(8):
    t0 = bar * 2.0; ch = CH[bar % 4]
    if t0 < 8:
        pat = [0, 2, 3, 1, 2, 3, 1, 2] if bar >= 2 else [0, 2, 3, 2]
        step = 2.0 / len(pat)
        for j, p in enumerate(pat):
            add(piano(ch[p] + 12, 2.2, 0.38 + 0.1 * (j == 0) + 0.06 * bar), t0 + j * step, 1.0, 0.25 * np.sin(j))
        add(piano(ch[0], 3.0, 0.42), t0, 0.9, -0.2)
    elif t0 < 16:
        for m in ch: add(piano(m, 2.4, 0.5), t0, 0.75)
        add(piano(ch[0] - 12, 2.4, 0.55), t0, 0.8)
        for j, p in enumerate([3, 2, 3, 1, 2, 3, 2, 1]):
            add(piano(ch[p] + 12, 1.4, 0.42), t0 + j * 0.25, 0.55, 0.3 * (-1) ** j)
MEL = [(8.0, 76), (9.0, 74), (9.5, 72), (10.0, 72), (11.0, 69), (12.0, 77), (13.0, 76), (13.5, 74), (14.0, 74), (15.0, 72)]
for t, m in MEL: add(piano(m, 2.0, 0.62), t, 0.85, 0.1)
for m in [53, 57, 60, 64, 69, 72]: add(piano(m, 5.0, 0.6), 16.0, 0.8)
add(piano(41, 5.0, 0.6), 16.0, 0.9)

# pad (soft detuned saws, low-passed, swells)
t = np.arange(N) / SR
pad = np.zeros(N)
for bar in range(10):
    t0 = bar * 2.0
    if t0 >= DUR: break
    ch = CH[bar % 4] if t0 < 16 else [53, 57, 60, 64]
    n = int((2.6 if t0 < 16 else DUR - t0) * SR); tt = np.arange(n) / SR
    env = np.minimum(1, tt / 0.4) * np.minimum(1, (n / SR - tt) / 0.5)
    s = np.zeros(n)
    for m in ch:
        for d in (-6, 0, 6):
            ph = rng.random()
            s += (2 * ((mtof(m) * 2 ** (d / 1200) * tt + ph) % 1) - 1)
    i = int(t0 * SR); k = min(n, N - i)
    pad[i:i + k] += (s * env)[:k] * 0.03
cut = np.interp(t, [0, 6, 8, 12, 16, 21], [500, 700, 2400, 3200, 2200, 600])
out = np.zeros(N); zi = np.zeros(2)
for i in range(0, N, 1024):
    b, a = butter(2, float(cut[i]) / (SR / 2), "low")
    out[i:i + 1024], zi = lfilter(b, a, pad[i:i + 1024], zi=zi)
padg = np.interp(t, [0, 2, 8, 12, 16, 21], [0.4, 0.7, 1.0, 1.25, 1.0, 0.9])
add(out * padg, 0, 1.0, -0.3); add(out * padg, 0.012, 0.8, 0.4)

# drums 8-16 (half-time), sub bass
def kick():
    n = int(0.4 * SR); tt = np.arange(n) / SR
    f = 44 + 90 * np.exp(-tt / 0.04)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.18) * 1.4) * 0.8
def rim():
    n = int(0.25 * SR); x = rng.standard_normal(n)
    b, a = butter(2, [1500 / (SR / 2), 6000 / (SR / 2)], "band")
    return lfilter(b, a, x) * np.exp(-np.arange(n) / (0.03 * SR)) * 0.5
def shaker():
    n = int(0.08 * SR); return hp(rng.standard_normal(n), 6000) * np.exp(-np.arange(n) / (0.02 * SR)) * 0.18
K, RM = kick(), rim()
side = np.ones(N)
for b in range(16, 32):
    tb = b * BEAT
    if b % 2 == 0:
        add(K, tb, 0.85)
        i = int(tb * SR); n = min(int(0.35 * SR), N - i)
        side[i:i + n] = np.minimum(side[i:i + n], 1 - 0.5 * np.exp(-np.arange(n) / (0.12 * SR)))
    if b % 4 == 3: add(RM, tb, 0.5, 0.1); add(reverb(np.pad(RM, (0, SR)), 0.5), tb, 0.6)
    add(shaker(), tb + 0.25, 0.6, -0.4); add(shaker(), tb, 0.35, 0.4)
for bar in range(4, 8):
    t0 = bar * 2.0; f = mtof(BASS[bar % 4]); n = int(2.0 * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * tt) * np.minimum(1, tt / 0.01) * np.minimum(1, (2.0 - tt) / 0.05) * 0.4
    i = int(t0 * SR); k = min(n, N - i)
    L[i:i + k] += x[:k] * side[i:i + k]; R[i:i + k] += x[:k] * side[i:i + k]

# swell into 8, soft impacts at 8 / 12 / 16
n = int(2.0 * SR); sw = lp(rng.standard_normal(n), 3000) * np.linspace(0, 1, n) ** 3 * 0.25
add(sw, 6.0, 1.0)
def impact(g=1.0):
    n = int(3.0 * SR); tt = np.arange(n) / SR
    s = np.sin(2 * np.pi * np.cumsum(30 + 50 * np.exp(-tt / 0.1)) / SR) * np.exp(-tt / 0.7) * 0.7
    s += lp(rng.standard_normal(n), 1200) * np.exp(-tt / 0.3) * 0.25
    return s * g
for tt_, g in ((8.0, 0.9), (12.0, 0.6), (16.0, 0.7)): add(impact(g), tt_, 1.0)

mono = (L + R) * 0.5
rv = reverb(mono, 0.32, 1.4)
L += rv; R += rv
fade = np.ones(N); i = int(19.2 * SR); fade[i:] = np.linspace(1, 0, N - i) ** 1.6
mx = np.tanh(np.stack([L * fade, R * fade], 1) * 1.1)
mx /= np.max(np.abs(mx)) / 0.89
sf.write(os.path.join(OUT, "music2.wav"), mx, SR)
print("out/music2.wav", DUR, "s")
