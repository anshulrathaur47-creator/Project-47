"""Soundtrack for the professional invite (v5): only the user's Jingle Bells track, no effects.
Plays 0 -> 13.12 s, then repeats from 4.39 s (same musical spot) to its end: 30.68 s. Run from the project folder."""
import numpy as np, soundfile as sf, librosa
SR = 48000
tr, _ = librosa.load("v3/track.mp3", sr=SR, mono=False)
if tr.ndim == 1: tr = np.stack([tr, tr])
A, B, X = 13.12, 4.39, int(0.03 * SR)
s1 = tr[:, : int(A * SR) + X].copy(); s2 = tr[:, int(B * SR):].copy()
f = np.linspace(0, 1, X); s1[:, -X:] *= 1 - f; s2[:, :X] *= f
mix = np.concatenate([s1[:, :-X], s1[:, -X:] + s2[:, :X], s2[:, X:]], axis=1)
mix /= np.abs(mix).max() / 0.95
sf.write("public/v5/music.wav", mix.T, SR)
print("music", round(mix.shape[1] / SR, 2), "s")
