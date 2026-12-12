# Final audio: the user's voiceover as-is + a made-in-code lo-fi tech bed (ducked under the voice)
# + SFX on every transition / pop / typed command (cue list exported from the scenes: build/sfx.json).
# usage: python3 audio/mix.py   -> build/audio.wav (48 kHz stereo, -14 LUFS, -1.5 dBTP)
import sys, os, json, subprocess, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
sys.path.insert(0, HERE)
import audiolib as L
from audiolib import *
from scipy.io import wavfile

L.SR = SR = 48000
CUE = json.load(open(os.path.join(ROOT, 'build', 'sfx.json')))
D = CUE['duration']; EV = CUE['events']; MUS = CUE['music']
LIB = os.path.expanduser('~/.claude/workspace/assets/sfx')

def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)

# ---------------- voice ----------------
vo = load(os.path.join(ROOT, 'input', 'voiceover.mp3'))
N = int(D * SR) + SR
voice = np.zeros(N); voice[:min(len(vo), N)] = vo[:N]
voice = hp(voice, 70)

# duck curve from the voice itself: music sits ~-22 dB under speech, lifts in pauses
e = np.sqrt(lp(voice ** 2, 4, 1).clip(1e-12)); e /= np.percentile(e[e > 1e-4], 95)
talking = lp((e > 0.12).astype(float), 1.6, 1).clip(0, 1)

# ---------------- music bed: 88 bpm lo-fi, chords per chapter ----------------
mx = Mix(D)
bpm = 88; beat = 60 / bpm; bar = beat * 4
PROG = {
    'intro':  [(57, 'm7'), (53, 'M7'), (60, 'add9'), (55, 'sus4')],      # Am7 Fmaj7 Cadd9 Gsus
    'cards':  [(62, 'm7'), (55, 'add9'), (60, 'M7'), (57, 'm7')],
    'setup':  [(53, 'M7'), (55, 'add9'), (57, 'm7'), (52, 'm7')],
    'step':   [(57, 'm7'), (62, 'm7'), (53, 'M7'), (55, 'sus4')],
    'warn':   [(57, 'm'), (53, 'M'), (55, 'M'), (52, 'm')],
    'outro':  [(53, 'M7'), (60, 'add9'), (55, 'add9'), (57, 'm7')],
}
for sec in MUS:   # {a, b, prog, drums}
    chords = PROG[sec['prog']]; t = sec['a']; i = 0
    t = sec['a'] + ((-(sec['a'] % bar)) % bar if sec.get('grid') else 0)
    while t < sec['b'] - 0.2:
        d = min(bar * 2, sec['b'] - t); r, q = chords[i % len(chords)]
        mx.music(t, pad(chord(r, q, 52, 72), d + 1.2, 0.6, 1.6, 1400, bright=4), 0.30)
        notes = chord(r, q, 64, 84)
        for k in range(int(d / (beat / 2))):    # rhodes-like pluck pattern
            if k % 4 in (0, 3) or (k % 8 == 6):
                n = notes[(0, 2, 1, 3, 2, 4, 1, 2)[k % 8] % len(notes)]
                mx.music(t + k * beat / 2 + (0.03 if k % 2 else 0), pluck(mf(n), 1.4, 0.6), 0.10, 0.25 * (1 if k % 2 else -1))
        rr = r - 24 if r >= 50 else r - 12
        for k in range(int(round(d / beat))):
            if k % 4 in (0, 2): mx.music(t + k * beat, bass(mf(rr), beat * 1.6, 3.5), 0.42 if k % 4 == 0 else 0.30)
        if sec.get('drums', 1):
            for k in range(int(round(d / beat))):
                tb = t + k * beat
                if k % 4 in (0, 2) or (k % 8 == 7): mx.music(tb, kick(0.55), 0.55)
                if k % 4 in (1, 3): mx.music(tb, snare(0.35), 0.28, 0.05)
                for j in range(2): mx.music(tb + j * beat / 2 + (beat * 0.08 if j else 0), hat(0.5 if j else 0.7), 0.16, 0.25)
        t += d; i += 1

music = mx.MUS.copy(); mx.MUS[:] = 0
mw = np.stack([music[0], music[1]])
music = lp(mw, 6500)                                   # warm, out of the way of the voice
duck_db = -10.5 * talking - 3.0                        # pause: -3 dB, speech: about -13.5 dB under the bed level
music *= 10 ** (duck_db / 20)
music *= 10 ** (-9 / 20)                               # bed level: speech ends up ~22 dB above music
tt = np.arange(music.shape[1]) / SR                    # end screen (last 12 s, no voice): bring the bed up 6 dB
music *= 10 ** (6 * np.clip((tt - (D - 12)) / 0.8, 0, 1) / 20)

# ---------------- SFX ----------------
cache = {}
def sfx(name):
    if name in cache: return cache[name]
    p = None
    for cand in (f'{LIB}/generated/{name}.wav', f'{LIB}/kenney/interface/{name}.ogg', f'{LIB}/kenney/impact/{name}.ogg'):
        if os.path.exists(cand): p = cand; break
    if p is None:
        synth = {'snip': lambda: np.concatenate([click(0.9), np.zeros(int(0.05 * SR)), click(0.7)]), 'tick': lambda: click(0.5),
                 'pop2': lambda: pop(0.8), 'thud': lambda: thud(0.6, 50, 0.9), 'swell': lambda: sweep_noise(1.2, 400, 3000, 0.4)}
        s = synth[name]()
    else: s = load(p)
    s = s / (np.abs(s).max() + 1e-9)
    cache[name] = s; return s
fx = np.zeros((2, N))
for ev in EV:
    s = sfx(ev['s']) * ev.get('g', 0.5)
    i = int(ev['t'] * SR)
    if i < 0 or i >= N: continue
    s = s[:N - i]; pan = ev.get('pan', 0)
    l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    fx[0, i:i + len(s)] += s * l; fx[1, i:i + len(s)] += s * r
fx *= 10 ** (-6 / 20) * (1 - 0.35 * talking)            # SFX a touch quieter while the voice is on

# ---------------- sum, master ----------------
mix = np.stack([voice, voice]) * 1.0 + music + fx
mix = mix[:, :int(D * SR)]
fo = int(3.0 * SR); mix[:, -fo:] *= np.linspace(1, 0, fo) ** 1.5
pk = np.abs(mix).max(); mix = mix / pk * 0.89
tmp = os.path.join(ROOT, 'build', 'audio_pre.wav')
wavfile.write(tmp, SR, mix.T.astype(np.float32))
# loudness: measure, gain to -14 LUFS, true-peak limit
meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
js = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1]); gain = -14 - float(js['input_i'])
out = os.path.join(ROOT, 'build', 'audio.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:level=false:attack=3:release=60', '-ar', '48000', '-c:a', 'pcm_s16le', out], check=True)
chk = subprocess.run(['ffmpeg', '-hide_banner', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('input', js['input_i'], 'LUFS -> gain', round(gain, 2), 'dB'); print('\n'.join(chk.strip().splitlines()[-12:]))
