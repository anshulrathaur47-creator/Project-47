"""Mix the score (out/music.wav) with the SFX cues for the Claude spec ad -> out/mix.wav (loudness set later by ffmpeg).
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


# ---- typing
typing(0.35, 2.78, -9); typing(14.15, 15.0, -13); typing(16.15, 16.95, -11); typing(22.1, 24.4, -15)
typing(26.12, 26.45, -11); typing(27.0, 27.92, -11); typing(32.1, 32.78, -11)

C = [
    # hook + reply
    (3.4, "pop", -3), (3.42, "whoosh-soft", -9), (4.0, "sparkle", -15), (5.45, "click", -9), (5.95, "sparkle", -11),
    (6.9, "whoosh-soft", -8), (7.45, "whoosh-deep", -3), (8.0, "boom-hit", -2),
    # burst words
    (9.0, "punch-hit", -11), (9.5, "punch-hit", -11), (10.0, "punch-hit", -11), (10.5, "punch-hit", -11),
    (11.45, "swoosh-reverse", -5), (12.05, "sparkle", -10), (14.0, "ding", -6),
    (15.35, "whoosh-deep", -4), (15.9, "whoosh-fast", -6),
    # phone
    (16.0, "whoosh-soft", -8), (17.0, "pop", -4),
    (17.5, "click", -9), (18.0, "click", -9), (18.5, "click", -9), (19.0, "click", -9), (19.5, "click", -9),
    (19.78, "whip-pan", -3),
    # beat cards
    (20.02, "pop", -8), (20.45, "whoosh-fast", -4), (20.52, "pop", -8), (20.95, "whip-pan", -4), (21.02, "pop", -8),
    (21.42, "swoosh-reverse", -6), (21.52, "pop", -8), (21.95, "camera-shutter", -2),
    # artifact
    (23.2, "pop", -11), (23.45, "pop", -11), (23.7, "pop", -11), (25.0, "swoosh-reverse", -6),
    (25.95, "glitch", -4),
    # terminal
    (26.6, "ding", -11), (28.0, "click", -7), (28.5, "click", -7), (29.0, "click", -7), (29.5, "click", -7),
    (30.35, "ding", -6), (30.42, "swoosh-reverse", -7), (30.5, "punch-hit", -8), (31.0, "sparkle", -8),
    (31.7, "whoosh-fast", -3),
    # research
    (32.9, "pop", -7), (33.0, "sparkle", -13), (34.0, "whoosh-soft", -8),
    (34.3, "click", -12), (34.8, "click", -12), (35.3, "click", -12),
    (35.8, "swoosh-reverse", -8), (36.0, "camera-shutter", -2), (36.42, "punch-hit", -10), (36.55, "pop", -7),
    # vision
    (37.0, "whoosh-soft", -9), (38.05, "click", -8), (38.4, "click", -8), (38.75, "click", -8), (39.1, "click", -8),
    (39.62, "whip-pan", -3),
    # voice
    (40.3, "sparkle", -14), (41.6, "sparkle", -9), (43.5, "whoosh-deep", -3), (44.0, "boom-hit", -3),
    # icons
    *[(44.0 + k * 0.375, "pop", -5) for k in range(8)],
    (47.0, "ding", -5), (47.25, "swoosh-reverse", -5), (48.0, "boom-hit", -2),
    # end
    (49.0, "sparkle", -10), (49.5, "pop", -4),
]
for i, (t, n, db) in enumerate(C):
    cue(t, n, db, pan=0.25 * np.sin(i * 1.7))
for k, t in enumerate(np.arange(33.1, 33.8, 0.13)):
    cue(t, "click", -13, pan=0.3 * (-1) ** k)
for k in range(8):
    cue(25.2 + k * 0.04, "pop", -16, pan=0.4 * (-1) ** k)

mix = np.tanh(mix * 1.0)
mix /= np.max(np.abs(mix)) / 0.95
sf.write(os.path.join(OUT, "mix.wav"), mix, SR, subtype="PCM_24")
print("out/mix.wav", round(N / SR, 2), "s")
