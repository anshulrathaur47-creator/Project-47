"""Sound design for "Golu ka Potty Time" (ASMR kids reel).

All sounds are made in code (numpy) or taken from the CC0 library in
~/.claude/workspace/assets/sfx. No music: the soft, satisfying sounds are the product.
Writes mix.wav (48 kHz stereo). Times match the scene table in make.py.
"""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
DUR = 36.0
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.expanduser("~/.claude/workspace/assets/sfx")
rng = np.random.default_rng(47)


def load(path, gain=1.0):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "s16le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32).reshape(-1, 2) / 32768.0
    return a * gain


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x, axis=0)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x, axis=0)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x, axis=0)


def tt(d):
    return np.arange(int(d * SR)) / SR


def stereo(m, pan=0.0):
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    return np.stack([m * l * 1.41, m * r * 1.41], 1)


def norm(x, peak=0.9):
    return x / (np.abs(x).max() + 1e-9) * peak


# ---------------------------------------------------------------- synths
def rumble(d=1.3):
    t = tt(d)
    env = np.sin(np.pi * t / d) ** 0.8
    low = lp(rng.standard_normal(len(t)), 140) * 4
    f = 70 + 25 * np.sin(2 * np.pi * 3.3 * t) + 15 * np.sin(2 * np.pi * 7 * t)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.6
    g = np.zeros(len(t))
    for k in range(7):  # little gurgles
        s = int((0.12 + k * 0.15 + rng.uniform(0, .05)) * SR)
        n = int(0.07 * SR)
        if s + n > len(t):
            break
        tk = np.arange(n) / SR
        fk = 320 - 1800 * tk + rng.uniform(-40, 40)
        g[s:s + n] += np.sin(2 * np.pi * np.cumsum(fk) / SR) * np.exp(-tk * 40) * 0.5
    return stereo(norm((low + tone) * env + lp(g, 900)) * 0.8)


def creak(d=1.1):
    t = tt(d)
    out = np.zeros(len(t))
    pos = 0.0
    while pos < d - 0.01:
        i = int(pos * SR)
        n = min(int(0.004 * SR), len(t) - i)
        out[i:i + n] += np.exp(-np.arange(n) / SR * 900)
        f = 38 + 30 * np.sin(np.pi * pos / d) + rng.uniform(-6, 6)
        pos += 1 / f
    out = bp(out, 500, 2600) * np.sin(np.pi * t / d) ** 0.6
    return stereo(norm(out) * 0.55, -0.2)


def plop():
    d = 0.9
    t = tt(d)
    f = 260 + 900 * np.exp(-t * 28)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    splash = bp(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 30) * 0.25
    drops = np.zeros(len(t))
    for k, (st, fr) in enumerate([(0.18, 1900), (0.31, 2400), (0.45, 1600)]):
        i, n = int(st * SR), int(0.05 * SR)
        tk = np.arange(n) / SR
        drops[i:i + n] += np.sin(2 * np.pi * np.cumsum(fr + 3000 * tk) / SR) * np.exp(-tk * 70) * (0.35 - k * .08)
    return stereo(norm(body + splash + drops) * 0.8)


def rustle(d=2.2, density=60):
    t = tt(d)
    n = rng.standard_normal(len(t))
    amp = np.zeros(len(t))
    for _ in range(int(density * d)):
        i = rng.integers(0, len(t) - 2000)
        amp[i:i + rng.integers(200, 1600)] += rng.uniform(0.3, 1.0)
    amp = lp(amp, 60) + 0.15
    x = bp(n, 1800, 9000) * amp * np.sin(np.pi * t / d) ** 0.4
    return stereo(norm(x) * 0.45, 0.15)


def squeak_roll(d=2.2):
    t = tt(d)
    f = 520 + 80 * np.sin(2 * np.pi * 2.5 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.5 * t)) ** 4
    return stereo(bp(x, 300, 3000) * 0.08 * np.sin(np.pi * t / d))


def flush(d=3.0):
    t = tt(d)
    env = np.clip(t / 0.15, 0, 1) * np.clip((d - t) / 1.4, 0, 1) ** 1.5
    n = rng.standard_normal(len(t))
    whoosh = lp(n, 2600) * (0.8 + 0.2 * np.sin(2 * np.pi * 4.5 * t))
    hiss = bp(n, 3000, 9000) * 0.25 * (0.6 + 0.4 * np.sin(2 * np.pi * 6 * t + 1))
    swirl_f = 90 + 40 * np.sin(2 * np.pi * 2.2 * t)
    gurg = np.sin(2 * np.pi * np.cumsum(swirl_f) / SR) * 0.35 * np.clip((t - 1.0) / 0.4, 0, 1)
    x = (whoosh + hiss + gurg) * env
    ref = bp(rng.standard_normal(len(t)), 1200, 5000) * 0.12 * np.clip((t - 2.0) / 0.3, 0, 1)  # refill
    m = norm(x + ref) * 0.85
    return np.stack([m * (1 + .15 * np.sin(2 * np.pi * 1.1 * t)), m * (1 - .15 * np.sin(2 * np.pi * 1.1 * t))], 1)


def droplet(fr=None):
    fr = fr or rng.uniform(1300, 2800)
    n = int(0.06 * SR)
    tk = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(fr + 4000 * tk) / SR) * np.exp(-tk * 80)


def stream(d=5.6):
    t = tt(d)
    env = np.clip(t / 0.3, 0, 1) * np.clip((d - t) / 0.4, 0, 1)
    n = rng.standard_normal((len(t), 2))
    x = bp(n, 600, 7000) * 0.5 + bp(n, 150, 600) * 0.25
    for _ in range(int(d * 22)):
        i = rng.integers(0, len(t) - 3000)
        x[i:i + 2880, rng.integers(0, 2)] += droplet() * rng.uniform(.2, .5)
    return norm(x * env[:, None]) * 0.55


def squish(d=2.0):
    t = tt(d)
    amp = np.zeros(len(t))
    for k in range(int(d * 5)):
        i = int((k / 5 + rng.uniform(0, .05)) * SR)
        m = min(int(0.16 * SR), len(t) - i)
        amp[i:i + m] += np.sin(np.pi * np.arange(m) / m)
    n = rng.standard_normal(len(t))
    wet = bp(n, 300, 2500) * amp
    bubbles = np.zeros(len(t))
    for _ in range(int(d * 30)):
        i = rng.integers(0, len(t) - 3000)
        bubbles[i:i + 2880] += droplet(rng.uniform(2500, 4500)) * 0.12
    return stereo(norm(wet + bubbles) * 0.5)


def bubble_pop():
    n = int(0.05 * SR)
    tk = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(700 + 30000 * tk) / SR) * np.exp(-tk * 90)
    x[:40] += rng.standard_normal(40) * 0.4
    return stereo(x * 0.6, rng.uniform(-.6, .6))


def page():
    d = 0.35
    t = tt(d)
    x = bp(rng.standard_normal(len(t)), 900, 6000) * np.exp(-((t - 0.1) / 0.06) ** 2)
    return stereo(norm(x) * 0.4, 0.3)


def thump():
    t = tt(0.4)
    x = np.sin(2 * np.pi * np.cumsum(110 - 120 * t) / SR) * np.exp(-t * 18) + lp(rng.standard_normal(len(t)), 400) * np.exp(-t * 30) * .3
    return stereo(norm(x) * 0.6)


def tap_squeak():
    t = tt(0.35)
    x = np.sin(2 * np.pi * np.cumsum(1100 + 300 * np.sin(2 * np.pi * 18 * t)) / SR) * np.sin(np.pi * t / .35) ** 2
    return stereo(x * 0.12, 0.2)


# ---------------------------------------------------------------- mix
def main():
    mix = np.zeros((int(DUR * SR), 2), np.float32)

    def put(clip, at, gain=1.0):
        i = int(at * SR)
        n = min(len(clip), len(mix) - i)
        if n > 0:
            mix[i:i + n] += clip[:n] * gain

    G = f"{LIB}/generated"
    K = f"{LIB}/kenney"
    # S1 playroom: block clicks, tummy rumble, surprise pop
    for at, k in [(0.35, 0), (0.95, 1), (1.55, 2)]:
        put(load(f"{K}/impact/impact_generic_light_00{k}.ogg"), at, 0.55)
    put(rumble(), 2.05, 0.9)
    put(load(f"{G}/pop.wav"), 2.35, 0.45)
    put(load(f"{G}/whip-pan.wav"), 4.32, 0.5)
    # S2 hallway run: soft footsteps
    t = 4.65
    k = 0
    while t < 8.75:
        put(load(f"{K}/impact/footstep_carpet_00{k % 5}.ogg"), t, 0.55)
        t += 0.27
        k += 1
    put(load(f"{G}/whoosh-soft.wav"), 8.7, 0.55)
    # S3 door
    put(creak(), 9.35, 0.85)
    put(load(f"{G}/sparkle.wav"), 10.6, 0.45)
    put(load(f"{G}/camera-shutter.wav"), 12.85, 0.35)
    # S4 sitting
    put(thump(), 13.45, 0.6)
    put(page(), 14.2, 0.8)
    put(page(), 15.0, 0.7)
    put(plop(), 16.35, 0.9)
    put(load(f"{G}/sparkle.wav"), 16.75, 0.35)
    put(load(f"{G}/whoosh-soft.wav"), 18.3, 0.45)
    # S5 tissue
    put(rustle(), 18.75, 0.9)
    put(squeak_roll(), 18.75, 1.0)
    put(load(f"{G}/whoosh-fast.wav"), 21.35, 0.3)
    # S6 flush
    put(load(f"{K}/interface/click_002.ogg"), 21.85, 0.8)
    put(flush(), 22.05, 0.95)
    put(load(f"{G}/swoosh-reverse.wav"), 24.75, 0.4)
    # S7 wash hands
    put(tap_squeak(), 25.15, 1.0)
    put(stream(), 25.35, 0.8)
    put(load(f"{K}/interface/click_004.ogg"), 26.0, 0.5)
    put(squish(2.6), 26.5, 0.7)
    for at in np.arange(27.4, 30.9, 0.31) + rng.uniform(0, .12, 12)[:len(np.arange(27.4, 30.9, 0.31))]:
        put(bubble_pop(), float(at), 0.5)
    put(load(f"{G}/ding.wav"), 30.55, 0.35)
    # S8 celebration
    put(load(f"{G}/whoosh-fast.wav"), 30.85, 0.4)
    put(load(f"{G}/sparkle.wav"), 31.4, 0.55)
    put(load(f"{K}/interface/confirmation_002.ogg"), 32.1, 0.6)
    for at in (31.25, 31.6, 32.0, 32.35):
        put(bubble_pop(), at, 0.35)
    put(load(f"{G}/ding.wav"), 33.3, 0.4)
    put(load(f"{G}/sparkle.wav"), 34.4, 0.3)

    # gentle fade at end, soft limiter
    f = np.clip((DUR - np.arange(len(mix)) / SR) / 0.8, 0, 1)
    mix *= f[:, None]
    mix = np.tanh(mix * 1.1) / 1.1
    out = os.path.join(HERE, "build", "mix.wav")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", out],
                   input=pcm.tobytes(), check=True)
    print("wrote", out)


if __name__ == "__main__":
    main()
