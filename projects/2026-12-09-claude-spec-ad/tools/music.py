"""Original score for the Claude spec ad, made in code (so it is ours and fits the cuts exactly).
120 bpm, F major (Dm9 - Bbmaj7 - Fmaj7 - Cadd9), 51 s:
  0-4 intro pad | 4-8 build + riser, gap before the drop | 8-32 groove | 32-40 breakdown |
  40-44 build | 44-48 drop | 48 final hit + tail.
Usage: python3 tools/music.py  ->  out/music.wav
"""
import os
import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter, lfilter_zi

SR = 44100
BPM = 120
BEAT = 60 / BPM
BAR = 4 * BEAT
DUR = 51.0
N = int(DUR * SR)
rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "out")
os.makedirs(OUT, exist_ok=True)

L = np.zeros(N); R = np.zeros(N)


def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)


def add(sig, t, gain=1.0, pan=0.0):
    """mix a mono or (2, n) signal at time t"""
    i = int(t * SR)
    if i >= N: return
    if sig.ndim == 1:
        sl, sr_ = sig * np.sqrt(0.5 * (1 - pan)), sig * np.sqrt(0.5 * (1 + pan))
    else:
        sl, sr_ = sig[0], sig[1]
    n = min(len(sl), N - i)
    L[i:i + n] += gain * sl[:n]; R[i:i + n] += gain * sr_[:n]


def saw(f, n, ph=0.0):
    """band-limited-ish saw (polyBLEP)"""
    dt = f / SR
    t = (ph + dt * np.arange(n)) % 1.0
    y = 2 * t - 1
    m = t < dt; x = t[m] / dt; y[m] -= x + x - x * x - 1
    m = t > 1 - dt; x = (t[m] - 1) / dt; y[m] -= x * x + x + x + 1
    return y


def lp(sig, fc, order=2):
    b, a = butter(order, min(fc, SR * 0.45) / (SR / 2), "low")
    return lfilter(b, a, sig)


def hp(sig, fc, order=2):
    b, a = butter(order, fc / (SR / 2), "high")
    return lfilter(b, a, sig)


def bp(sig, f0, f1):
    b, a = butter(2, [f0 / (SR / 2), min(f1, SR * 0.45) / (SR / 2)], "band")
    return lfilter(b, a, sig)


def lp_sweep(sig, fcs, chunk=512):
    """time-varying low-pass: fcs is a cutoff per sample (evaluated per chunk)"""
    out = np.zeros_like(sig)
    zi = None
    for i in range(0, len(sig), chunk):
        fc = float(np.clip(fcs[min(i, len(fcs) - 1)], 40, SR * 0.45))
        b, a = butter(2, fc / (SR / 2), "low")
        if zi is None: zi = lfilter_zi(b, a) * sig[0]
        out[i:i + chunk], zi = lfilter(b, a, sig[i:i + chunk], zi=zi)
    return out


def env_ar(n, a, r, sus=1.0):
    e = np.ones(n) * sus
    na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, sus, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e


def expdec(n, tau): return np.exp(-np.arange(n) / (tau * SR))


def reverb(x, wet=0.3, size=1.0):
    combs = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533]
    y = np.zeros_like(x)
    for k, d in enumerate(combs):
        D = int(d * size * SR); g = 0.82
        a = np.zeros(D + 1); a[0] = 1; a[-1] = -g
        y += lfilter([1], a, x) / len(combs)
    for d, g in [(0.005, 0.7), (0.0017, 0.7)]:
        D = int(d * SR); b = np.zeros(D + 1); b[0] = -g; b[-1] = 1; a = np.zeros(D + 1); a[0] = 1; a[-1] = -g
        y = lfilter(b, a, y)
    return lp(y, 6000) * wet


# ------------------------------------------------------------------ arrangement
CHORDS = [[50, 53, 57, 60, 64], [46, 50, 53, 57, 60], [53, 57, 60, 64, 67], [48, 52, 55, 62, 67]]  # Dm9 Bbmaj7 Fmaj7 Cadd9
ROOTS = [38, 34, 41, 36]
NBARS = int(np.ceil(DUR / BAR))
chord_of = lambda b: CHORDS[b % 4]


def section(t):
    if t < 4: return "intro"
    if t < 8: return "build"
    if t < 32: return "groove"
    if t < 40: return "break"
    if t < 44: return "build2"
    if t < 48: return "drop"
    return "end"


# ---- pad (supersaw, detuned, wide), cutoff automation
pad = np.zeros((2, N))
for b in range(NBARS):
    t0 = b * BAR
    if t0 >= DUR: break
    length = BAR + 0.5 if b < 24 else DUR - t0
    n = int(length * SR)
    e = env_ar(n, 0.25 if b else 1.6, 0.5)
    for m in chord_of(b if b < 24 else 0):
        for v in range(6):
            det = (v - 2.5) * 7  # cents
            f = mtof(m) * 2 ** (det / 1200)
            s = saw(f, n, rng.random()) * e * 0.045
            pan = (v - 2.5) / 2.5 * 0.8
            i = int(t0 * SR); k = min(n, N - i)
            pad[0, i:i + k] += s[:k] * np.sqrt(0.5 * (1 - pan)); pad[1, i:i + k] += s[:k] * np.sqrt(0.5 * (1 + pan))
tt = np.arange(N) / SR
cut = np.interp(tt, [0, 4, 7.7, 8, 32, 33, 40, 43.8, 44, 48, 51], [500, 700, 3200, 2600, 2600, 1100, 1300, 3600, 3000, 2600, 900])
pad = np.stack([lp_sweep(pad[0], cut), lp_sweep(pad[1], cut)])

# ---- drums
kicks, claps, hats, ohats = [], [], [], []
nbeats = int(DUR / BEAT)
for k in range(nbeats):
    t = k * BEAT; s = section(t)
    if s in ("groove", "drop") or (s == "build2" and t >= 40.0):
        kicks.append(t)
    if s in ("groove", "drop") and k % 4 in (1, 3):
        claps.append(t)
    if s == "break" and k % 4 == 3:
        claps.append(t)
    if s in ("groove", "drop", "break", "build2"):
        hats.append(t + BEAT / 2)
        if s in ("groove", "drop"): ohats.append(t + BEAT / 2) if k % 2 == 1 else None
    if s == "build" and t >= 5.0:
        hats.append(t); hats.append(t + BEAT / 2)
    if s in ("groove", "drop") and (t >= 12):
        hats.append(t + BEAT / 4); hats.append(t + 3 * BEAT / 4)
kicks = [t for t in kicks if not (7.75 <= t < 8.0)]

def kick():
    n = int(0.45 * SR); tt_ = np.arange(n) / SR
    f = 46 + 110 * np.exp(-tt_ / 0.045)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * expdec(n, 0.16)
    s[:200] += rng.standard_normal(200) * np.linspace(0.6, 0, 200)
    return np.tanh(s * 1.6) * 0.9

def clap():
    n = int(0.35 * SR); x = rng.standard_normal(n)
    e = np.zeros(n)
    for d in (0, 0.011, 0.022):
        i = int(d * SR); e[i:] += expdec(n - i, 0.012 if d < 0.02 else 0.09)
    return bp(x * e, 900, 5200) * 0.55

def hat(open_=False):
    n = int((0.16 if open_ else 0.045) * SR)
    return hp(rng.standard_normal(n), 7000) * expdec(n, 0.05 if open_ else 0.012) * 0.28

K, CL = kick(), clap()
for t in kicks: add(K, t, 0.95)
for t in claps: add(CL, t, 0.55, 0.05); add(reverb(np.pad(CL, (0, SR))), t, 0.6)
for j, t in enumerate(hats): add(hat(), t, 0.5, -0.3 if j % 2 else 0.3)
for t in ohats: add(hat(True), t, 0.35, 0.2)

# snare rolls before the drops
for t0, t1 in [(7.0, 7.75), (43.0, 43.9)]:
    t = t0; step = 0.125
    while t < t1:
        g = 0.25 + 0.5 * (t - t0) / (t1 - t0)
        add(CL, t, g * 0.6); t += step
        if t > t0 + (t1 - t0) * 0.5: step = 0.0625

# ---- sidechain curve from the kicks
side = np.ones(N)
for t in kicks:
    i = int(t * SR); n = min(int(0.3 * SR), N - i)
    side[i:i + n] = np.minimum(side[i:i + n], 1 - 0.65 * np.exp(-np.arange(n) / (0.09 * SR)) * (np.arange(n) > 10) - 0.65 * (np.arange(n) <= 10))
side = lp(side, 60)
L += pad[0] * side * 1.0; R += pad[1] * side * 1.0

# ---- bass (sub sine + soft saw), 8th-note pulse in the groove, held in the breakdown
for b in range(NBARS):
    t0 = b * BAR
    if t0 >= 48 or t0 < 8: continue
    f = mtof(ROOTS[b % 4])
    s = section(t0)
    notes = [(t0 + i * BEAT / 2, BEAT / 2 * 0.9) for i in range(8)] if s in ("groove", "drop", "build2") else [(t0, BAR)]
    for (tn, dn) in notes:
        n = int(dn * SR)
        x = np.sin(2 * np.pi * f * np.arange(n) / SR) * 0.55 + lp(saw(f * 2, n), 600) * 0.18
        x *= env_ar(n, 0.005, 0.04) * (0.45 if s == "break" else 1.0)
        i = int(tn * SR); k = min(n, N - i)
        L[i:i + k] += x[:k] * side[i:i + k]; R[i:i + k] += x[:k] * side[i:i + k]

# ---- pluck arp with ping-pong delay
arp = np.zeros((2, N))
pattern = [0, 2, 4, 2, 1, 3, 4, 3, 0, 2, 4, 2, 1, 4, 3, 2]
for b in range(NBARS):
    t0 = b * BAR
    if t0 < 4 or t0 >= 48: continue
    ch = chord_of(b)
    for j, p in enumerate(pattern):
        t = t0 + j * BEAT / 4
        if section(t) == "build" and t < 5.5 and j % 2: continue
        m = ch[p] + 12
        n = int(0.32 * SR)
        x = saw(mtof(m), n) * expdec(n, 0.09)
        x = lp(x, 3200 if section(t) != "break" else 2200) * 0.16
        pan = 0.35 if j % 2 else -0.35
        i = int(t * SR); k = min(n, N - i)
        arp[0, i:i + k] += x[:k] * np.sqrt(0.5 * (1 - pan)); arp[1, i:i + k] += x[:k] * np.sqrt(0.5 * (1 + pan))
d = int(0.375 * SR)
for rep in range(1, 4):
    g = 0.38 ** rep
    src = arp.copy()
    if rep % 2: src = src[::-1]
    arp[:, d * rep:] += src[:, :-d * rep] * g
arp_gain = np.interp(tt, [0, 4, 6, 8, 32, 40, 44, 48], [0, 0.3, 0.7, 1, 1, 1.1, 1, 1])
L += arp[0] * arp_gain; R += arp[1] * arp_gain

# ---- bright chord stabs in the last drop
for b in range(22, 24):
    t0 = b * BAR
    for off in (0.0, 0.75, 1.5):
        n = int(0.22 * SR)
        x = sum(saw(mtof(m + 12) * 2 ** (dd / 1200), n) for m in chord_of(b) for dd in (-9, 9))
        x = lp(x * expdec(n, 0.08), 4200) * 0.05
        add(x, t0 + off, 1.0, 0.0)

# ---- risers, impacts
def riser(dur):
    n = int(dur * SR); x = rng.standard_normal(n)
    fc = np.geomspace(300, 9000, n)
    y = lp_sweep(x, fc) * np.linspace(0, 1, n) ** 2 * 0.35
    ph = 2 * np.pi * np.cumsum(np.geomspace(180, 1400, n)) / SR
    y += np.sin(ph) * np.linspace(0, 1, n) ** 3 * 0.06
    return y

def impact():
    n = int(2.2 * SR); tt_ = np.arange(n) / SR
    f = 32 + 70 * np.exp(-tt_ / 0.12)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * expdec(n, 0.6) * 0.9
    s += lp(rng.standard_normal(n), 1800) * expdec(n, 0.25) * 0.45
    return s

add(riser(2.25), 5.5, 1.0)
add(riser(3.9), 40.0, 1.0)
IMP = impact()
for t in (8.0, 44.0, 48.0): add(IMP, t, 0.9); add(reverb(np.pad(IMP, (0, SR))), t, 0.8)

# ---- gap right before the drops (tension), master
for t0, t1 in [(7.78, 7.99), (43.9, 43.99)]:
    i0, i1 = int(t0 * SR), int(t1 * SR)
    ramp = np.ones(N); ramp[i0:i1] = 0.12
    L *= lp(ramp, 200) if False else ramp; R *= ramp
rv = reverb((L + R) * 0.5, 0.18, 1.3)
L += rv; R += rv
fade = np.ones(N); i = int(49.6 * SR); fade[i:] = np.linspace(1, 0, N - i) ** 1.5
L *= fade; R *= fade
mx = np.tanh(np.stack([L, R], 1) * 0.9)
mx /= np.max(np.abs(mx)) / 0.89
sf.write(os.path.join(OUT, "music.wav"), mx, SR)
print("out/music.wav", round(DUR, 1), "s")
