#!/usr/bin/env python3
"""Mix public/audio.mp3: voice-over + looped lofi bed (auto-ducked under the voice) + SFX cues from src/timeline.json.

usage: mix.py <vo.mp3> <music.mp3>
Music sits ~22 dB under the voice while it speaks and rises a little in pauses and the end screen.
"""
import json, subprocess, sys
import numpy as np

SR = 48000


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def db(x):
    return 10 ** (x / 20)


def main():
    vo_p, mu_p = sys.argv[1:3]
    tl = json.load(open("src/timeline.json", encoding="utf-8"))
    n = int(tl["total"] * SR) + SR
    out = np.zeros((n, 2), np.float32)

    vo = load(vo_p)
    peak = np.abs(vo).max() or 1
    vo *= 0.89 / peak
    out[: len(vo)] += vo

    # voice envelope (50 ms RMS, smoothed) → duck the music
    hop = SR // 20
    mono = vo.mean(1)
    frames = len(mono) // hop
    rms = np.sqrt((mono[: frames * hop].reshape(frames, hop) ** 2).mean(1))
    act = (rms > 0.02).astype(np.float32)
    # hold 0.4 s after speech, then smooth attack/release
    hold = np.convolve(act, np.ones(8), mode="full")[:frames] > 0
    env = np.zeros(frames, np.float32); g = 0.0
    for i, h in enumerate(hold):
        tgt = 1.0 if h else 0.0
        g += (tgt - g) * (0.5 if tgt > g else 0.08)
        env[i] = g
    env_s = np.interp(np.arange(n) / hop, np.arange(frames), env, right=0.0).astype(np.float32)

    mu = load(mu_p)
    # loop the bed with 0.5 s crossfades
    xf = SR // 2
    bed = np.zeros((n, 2), np.float32); pos = 0
    ramp = np.linspace(0, 1, xf, dtype=np.float32)[:, None]
    while pos < n:
        seg = mu.copy()
        seg[:xf] *= ramp if pos > 0 else 1
        seg[-xf:] *= ramp[::-1]
        end = min(n, pos + len(seg))
        bed[pos:end] += seg[: end - pos]
        pos += len(mu) - xf
    mpk = np.abs(mu).max() or 1
    bed *= 0.89 / mpk
    gain = db(-24) * env_s + db(-15) * (1 - env_s)  # under voice / in pauses
    post = np.clip((np.arange(n) / SR - (len(vo) / SR + 0.2)) / 1.0, 0, 1)  # end screen: music comes up
    gain = gain * (1 - post) + db(-8) * post
    fade_in = np.clip(np.arange(n) / (1.5 * SR), 0, 1)
    fade_out = np.clip((n - SR - np.arange(n)) / (3.0 * SR), 0, 1)
    out += bed * (gain * fade_in * fade_out)[:, None]

    cache = {}
    for t, name, g in tl["sfx"]:
        if name not in cache:
            s = load(f"public/sfx/{name}.wav"); cache[name] = s / (np.abs(s).max() or 1)
        s = cache[name] * db(g) * 0.89
        a = int(t * SR); b = min(n, a + len(s))
        if a < n:
            out[a:b] += s[: b - a]

    out = np.tanh(out * 1.05) / np.tanh(1.05)  # soft clip, just in case
    tmp = "public/audio_raw.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", tmp], input=out.astype(np.float32).tobytes(), check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-b:a", "192k", "public/audio.mp3"], check=True)
    subprocess.run(["rm", "-f", tmp])
    print("public/audio.mp3", round(n / SR, 2), "s,", len(tl["sfx"]), "sfx")


if __name__ == "__main__":
    main()
