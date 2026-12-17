"""Mix for the simple ad (v2): out/music2.wav + a few CC0 SFX -> out/mix2.wav"""
import os
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "out")
SFX = os.path.expanduser("~/.claude/workspace/assets/sfx/generated"); SR = 44100
mix, sr = sf.read(os.path.join(OUT, "music2.wav")); assert sr == SR
mix = mix * 0.85; N = len(mix)


def cue(t, name, db=-6.0, dur=None, pan=0.0, fade=0.03):
    x, r = sf.read(os.path.join(SFX, name + ".wav"), always_2d=True); assert r == SR
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x / (np.max(np.abs(x)) + 1e-9)
    if dur: x = x[: int(dur * SR)].copy()
    f = min(int(fade * SR), len(x) // 2)
    if f: x[-f:] *= np.linspace(1, 0, f)[:, None]
    x = x * 10 ** (db / 20) * np.array([np.sqrt(1 - pan), np.sqrt(1 + pan)])
    i = int(t * SR); k = min(len(x), N - i); mix[i:i + k] += x[:k]


for a, b, db in [(0.35, 1.05, -10), (2.05, 2.9, -10), (4.35, 5.3, -10)]:
    cue(a, "typing", db, dur=b - a, fade=0.05)
for a, b in [(1.65, 1.95), (3.35, 3.7)]:  # backspaces
    for k, t in enumerate(np.arange(a, b, 0.06)): cue(t, "click", -15, pan=0.2 * (-1) ** k)
for t, n, db in [(6.0, "pop", -4), (6.03, "whoosh-soft", -10), (6.3, "sparkle", -15), (7.0, "sparkle", -14),
                 (7.4, "whoosh-deep", -6), (8.0, "boom-hit", -6), (12.0, "sparkle", -10), (12.2, "whoosh-soft", -12),
                 (16.0, "swoosh-reverse", -12), (18.2, "pop", -5)]:
    cue(t, n, db)
mix = np.tanh(mix); mix /= np.max(np.abs(mix)) / 0.95
sf.write(os.path.join(OUT, "mix2.wav"), mix, SR, subtype="PCM_24"); print("out/mix2.wav")
