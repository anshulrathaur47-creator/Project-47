"""v3 Hype mix: the score (out/music.wav) + SFX cues locked to the Hype scenes -> out/mix3.wav (loudness set later by ffmpeg).
All SFX are CC0 (assets/sfx/generated in the workspace)."""
import os
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "out")
SFX = os.path.expanduser("~/.claude/workspace/assets/sfx/generated")
SR = 44100

mus, sr = sf.read(os.path.join(OUT, "music.wav"))
assert sr == SR
mix = mus.copy() * 0.82
N = len(mix)
cache = {}


def load(name):
    if name not in cache:
        x, r = sf.read(os.path.join(SFX, name + ".wav"), always_2d=True)
        if r != SR: x = resample_poly(x, SR, r, axis=0)
        if x.shape[1] == 1: x = np.repeat(x, 2, 1)
        cache[name] = x / (np.max(np.abs(x)) + 1e-9)
    return cache[name]


def cue(t, name, db=-6.0, dur=None, pan=0.0, fade=0.03):
    x = load(name)
    if dur: x = x[: int(dur * SR)].copy()
    n = len(x); f = min(int(fade * SR), n // 2)
    if f: x[-f:] *= np.linspace(1, 0, f)[:, None]
    g = 10 ** (db / 20)
    x = x * g * np.array([np.sqrt(0.5 * (1 - pan)) * 1.414, np.sqrt(0.5 * (1 + pan)) * 1.414])
    i = int(t * SR)
    if i >= N: return
    k = min(n, N - i)
    mix[i:i + k] += x[:k]


def typing(a, b, db=-11):
    t = a
    while t < b:
        d = min(2.9, b - t)
        cue(t, "typing", db, dur=d, fade=0.05)
        t += d



typing(17.8, 18.62, -11)

C = [
    # 0-4 hook
    (0.12, "sparkle", -14), (0.5, "whoosh-soft", -11), (3.3, "swoosh-reverse", -6), (3.8, "pop", -6),
    # 4-8 streak -> pill -> zoom-through
    (4.2, "whoosh-fast", -5), (4.88, "sparkle", -10), (5.6, "click", -11), (6.6, "sparkle", -15),
    (7.45, "whoosh-deep", -3), (8.0, "boom-hit", -2),
    # 8-12 logo morph
    (9.0, "punch-hit", -9), (9.45, "swoosh-reverse", -7), (9.95, "pop", -5), (9.97, "sparkle", -11), (10.5, "whoosh-soft", -10),
    (10.75, "pop", -6), (11.0, "pop", -6), (11.25, "pop", -6), (11.5, "pop", -5), (11.6, "whoosh-fast", -6),
    # 12-14 icon grid
    (12.05, "sparkle", -10), (13.45, "whoosh-deep", -5),
    # 14-17.5 dark cloud
    (14.0, "pop", -5), (14.05, "glitch", -16), (15.9, "ding", -7), (16.95, "swoosh-reverse", -5), (17.15, "sparkle", -8),
    # 17.5-20 phone prompt
    (17.5, "whoosh-fast", -7), (18.5, "whoosh-soft", -8), (19.3, "click", -5), (19.4, "pop", -4), (19.42, "sparkle", -10),
    # 20-22 colour cards
    *[(20.0 + k * 0.5, "camera-shutter", -6) for k in range(4)], *[(20.0 + k * 0.5, "punch-hit", -13) for k in range(4)],
    # 22-26 create -> clock -> list -> collage
    (22.0, "pop", -6), (22.45, "sparkle", -10), (22.9, "click", -4), (23.0, "whoosh-soft", -9), (23.6, "pop", -8),
    (24.3, "whoosh-deep", -6), (25.0, "whoosh-soft", -10),
    # 26-32 amber
    (26.0, "whoosh-fast", -6), (26.05, "pop", -7), (27.6, "pop", -5), (28.5, "swoosh-reverse", -8),
    (29.35, "whoosh-deep", -6), (30.3, "whoosh-soft", -12), (31.65, "whip-pan", -3),
    # 32-36 white voice
    (32.0, "pop", -5), (33.0, "click", -4), (33.05, "sparkle", -9), (34.1, "whoosh-soft", -10), (35.0, "pop", -4), (35.02, "sparkle", -10),
    # 36-40 phones
    (36.0, "whoosh-fast", -5), (36.5, "camera-shutter", -7), (37.0, "camera-shutter", -7), (37.5, "camera-shutter", -7),
    (38.0, "whoosh-soft", -7), (39.0, "sparkle", -10), (39.02, "whoosh-soft", -12),
    # 40-44 reel ready
    (40.0, "whoosh-fast", -6), (40.15, "pop", -6), (40.6, "swoosh-reverse", -8), (41.0, "pop", -10), (41.3, "pop", -10), (41.6, "pop", -10),
    (42.0, "ding", -4), (42.15, "pop", -6), (43.0, "whoosh-deep", -3), (44.0, "boom-hit", -2),
    # 44-48 icon pops
    *[(44.5 + k * 0.5, "pop", -4) for k in range(6)], *[(44.5 + k * 0.5, "punch-hit", -14) for k in range(6)],
    (47.5, "sparkle", -6), (47.5, "pop", -4),
    # 48-51 end
    (48.0, "boom-hit", -2), (48.45, "whoosh-soft", -10), (49.0, "sparkle", -12), (49.5, "pop", -4),
]
for i, (t, n, db) in enumerate(C):
    cue(t, n, db, pan=0.25 * np.sin(i * 1.7))
for k in range(14):  # icon grid wave
    cue(12.0 + k * 0.045, "pop", -17, pan=0.45 * np.sin(k * 2.1))
for k in range(6):  # clock ticks
    cue(23.05 + k * 0.1, "click", -17, pan=0.3 * (-1) ** k)
for k in range(6):  # list checks
    cue(23.9 + k * 0.13, "click", -12, pan=0.25 * (-1) ** k)
for k in range(9):  # collage cards land
    cue(24.4 + k * 0.05, "pop", -15, pan=0.5 * np.sin(k * 1.3))
for k in range(9):  # amber dots
    cue(26.98 + k * 0.035, "pop", -14, pan=0.3 * np.sin(k))
for k in range(4):  # panel buttons
    cue(27.7 + k * 0.06, "click", -13, pan=0.4 * (k / 1.5 - 1))

mix = np.tanh(mix * 1.0)
mix /= np.max(np.abs(mix)) / 0.95
sf.write(os.path.join(OUT, "mix3.wav"), mix, SR, subtype="PCM_24")
print("out/mix3.wav", round(N / SR, 2), "s")
