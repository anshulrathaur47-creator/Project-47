"""Mix the kidney reel audio: Kokoro VO + SFX on cuts/actions + a quiet ducked music bed.

python3 tools/mix.py  ->  audio/mix.wav (48 kHz stereo)
"""
import os
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter

SR = 48000
W = os.path.expanduser('~/.claude/workspace/assets')
GEN = f'{W}/sfx/generated'
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DUR = 63.7


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def movavg(x, k):
    c = np.concatenate([[0.0], np.cumsum(x, dtype=np.float64)])
    i = np.arange(len(x))
    a = np.clip(i - k // 2, 0, len(x)); b = np.clip(i + k - k // 2, 0, len(x))
    return ((c[b] - c[a]) / k).astype(np.float32)


def db(x):
    return 10 ** (x / 20)


N = int(DUR * SR)
fx = np.zeros(N, np.float32)


def put(sig, t, gain_db=0.0):
    i = int(t * SR)
    if i >= N:
        return
    s = sig[: N - i] * db(gain_db)
    fx[i:i + len(s)] += s


def drip(f0=900, f1=2200, d=0.09):
    t = np.arange(int(d * SR)) / SR
    f = f0 + (f1 - f0) * (t / d) ** 0.6
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t * 38) * 0.6).astype(np.float32)


def pour(d, seed=1):
    """Running water: band-limited noise with a slow random wobble."""
    rng = np.random.default_rng(seed)
    n = int(d * SR)
    x = rng.standard_normal(n).astype(np.float32)
    # simple one-pole lowpass + highpass to get a hiss band
    y = lfilter([0.12], [1, -0.88], x).astype(np.float32)
    y = y - movavg(y, 200)
    wob = 0.75 + 0.25 * np.sin(2 * np.pi * 3.1 * np.arange(n) / SR + rng.random() * 6)
    env = np.minimum(1, np.minimum(np.arange(n) / (0.25 * SR), (n - np.arange(n)) / (0.4 * SR)))
    y = y * wob * env
    return (y / (np.abs(y).max() + 1e-9) * 0.5).astype(np.float32)


S = {k: load(f'{GEN}/{k}.wav') for k in
     ['whoosh-deep', 'whoosh-fast', 'whoosh-soft', 'whip-pan', 'swoosh-reverse', 'boom-hit', 'heartbeat',
      'downlifter', 'riser', 'ding', 'sparkle', 'pop', 'glitch']}
drop = load(f'{W}/sfx/kenney/interface/drop_002.ogg')

# --- cuts (shot starts) with varied transition sounds ---------------------
cuts = [(3.25, 'whoosh-deep', -8), (7.0, 'whip-pan', -9), (15.1, 'whoosh-fast', -9),
        (20.6, 'whoosh-soft', -8), (25.9, 'whoosh-deep', -7), (28.7, 'whip-pan', -9),
        (32.45, 'swoosh-reverse', -10), (37.55, 'whoosh-soft', -8), (43.35, 'whoosh-fast', -9),
        (47.3, 'whip-pan', -9), (51.42, 'whoosh-soft', -9), (54.9, 'whoosh-fast', -9),
        (58.3, 'whoosh-deep', -8)]
for t, k, g in cuts:
    put(S[k], max(0, t - 0.12), g)

# --- actions ---------------------------------------------------------------
put(S['heartbeat'], 0.05, -6)          # x-ray reveal
put(S['downlifter'], 2.15, -10)        # kidneys go grey
put(S['glitch'], 5.3, -14)             # "zehreela"
for t in (7.9, 8.85, 9.8, 10.75):      # faucet drips into the beaker
    put(drip(), t, -12)
put(S['boom-hit'], 11.5, -5)           # dip to black: "lekin asal me"
put(S['heartbeat'], 15.35, -9)         # heart pumps blood
put(S['sparkle'], 21.6, -10)           # 10 lakh nephrons
for t in (29.4, 30.2, 31.0, 31.7):     # blood cells bounce off the sieve
    put(S['pop'], t, -16)
for t in (33.0, 33.6, 34.3, 35.0, 35.8, 36.5):  # small stuff slips through
    put(drop, t, -16)
put(S['sparkle'], 39.4, -11)           # sugar goes back
put(pour(3.4, 2), 43.8, -20)           # bladder fills
put(pour(3.8, 3), 47.5, -17)           # bathtub fills
put(S['pop'], 53.45, -10)              # "1.5 litre"
put(S['riser'], 54.25, -13)            # build to 99%
put(S['ding'], 55.75, -7)              # "99%"
put(pour(2.6, 4), 56.3, -21)           # water arcs back
put(S['sparkle'], 61.2, -11)           # clean blood, thumbs up
put(S['downlifter'], 62.6, -14)

# --- VO ---------------------------------------------------------------------
vo = load(os.path.join(HERE, 'audio/vo.wav'))
vo = np.pad(vo, (0, max(0, N - len(vo))))[:N]

# --- music bed: looped, quiet, ducked under the voice -------------------------
bed = load(f'{W}/music/generated/lofi-chill-82bpm.mp3')
reps = int(np.ceil(N / len(bed))) + 1
bed = np.tile(bed, reps)[:N]
env = np.abs(vo)
k = int(0.25 * SR)
env = movavg(env, k)
duck = 1 - 0.55 * np.clip(env / (env.max() * 0.25), 0, 1)
t = np.arange(N) / SR
fade = np.clip(t / 1.0, 0, 1) * np.clip((DUR - t) / 1.2, 0, 1)
bed = bed * db(-21) * duck * fade

side = fx + bed
off = int(0.009 * SR)  # tiny stereo width for bed/sfx: right channel 9 ms late
right = vo.copy()
right[off:] += side[:-off]
st = np.stack([vo + side, right], 1)
peak = np.abs(st).max()
if peak > 0.98:
    st *= 0.98 / peak
out = os.path.join(HERE, 'audio/mix.wav')
wavfile.write(out, SR, (np.clip(st, -1, 1) * 32767).astype(np.int16))
print('wrote', out, f'{N / SR:.2f}s peak {peak:.2f}')
