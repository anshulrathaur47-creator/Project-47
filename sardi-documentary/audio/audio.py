# Documentary score + sound design, timed to src/timeline.json.
# If build/voice.wav exists (a recorded narration), it is mixed in and the music ducks under each spoken line.
# usage: ./py audio/audio.py build/audio.wav
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audiolib import *

HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, '..', 'src', 'timeline.json')))
D = TL['duration']; CH = {c['id']: c for c in TL['chapters']}
A = lambda i, n: CH[i]['lines'][n]['a']; B = lambda i, n: CH[i]['lines'][n]['b']
S = lambda i: CH[i]['start']; E = lambda i: CH[i]['end']
mx = Mix(D)

# ---------------- music: D minor home, chords of ~8 s, colour changes per chapter ----------------
Dn, F, G, A_, Bb, C, Eb = 62, 65, 67, 69, 70, 60, 63
THEMES = {
    'cold':   ([(Dn, 'madd9'), (Bb, 'M7'), (G, 'm7'), (A_, 'sus4')], 900, 0.30),
    'warm':   ([(F, 'M7'), (C, 'add9'), (Dn, 'm7'), (Bb, 'M7')], 1500, 0.28),
    'pulse':  ([(Dn, 'm'), (Bb, 'M'), (F, 'M'), (C, 'M')], 1300, 0.24),
    'drama':  ([(Dn, 'm'), (G, 'm'), (Bb, 'M'), (A_, '7')], 1200, 0.30),
    'air':    ([(G, 'madd9'), (Eb, 'M7'), (Bb, 'add9'), (F, 'sus2')], 1700, 0.26),
    'sea':    ([(Dn, 'm7'), (F, 'add9'), (C, 'sus2'), (Bb, 'M7')], 1200, 0.26),
    'fog':    ([(Dn, 'sus2'), (Dn, 'sus2'), (Bb, 'M7'), (Dn, 'sus2')], 800, 0.24),
    'hope':   ([(F, 'add9'), (C, 'M'), (Dn, 'm7'), (Bb, 'M7')], 1700, 0.30),
}
PLAN = [('open', 'cold'), ('memory', 'warm'), ('data', 'pulse'), ('global', 'drama'), ('city', 'pulse'), ('wd', 'air'), ('ocean', 'sea'),
        ('coldwave', 'pulse'), ('fog', 'fog'), ('life', 'warm'), ('future', 'drama'), ('outro', 'hope')]
CHORD = 8.0
prog_all = []
for cid, th in PLAN:
    chords, cut, g = THEMES[th]
    t0, t1 = S(cid), E(cid)
    if cid == 'future':  # tension, then hope on the last line
        t1 = A('future', 3) - 0.5
    i = 0; t = t0
    while t < t1 - 0.5:
        d = min(CHORD, t1 - t); r, q = chords[i % len(chords)]
        prog_all.append((t, d, r, q, cut, g, th)); t += d; i += 1
    if cid == 'future':
        chords, cut, g = THEMES['hope']; t = A('future', 3) - 0.5; i = 0
        while t < E('future') - 0.5:
            d = min(CHORD, E('future') - t); r, q = chords[i % len(chords)]; prog_all.append((t, d, r, q, cut, g, 'hope')); t += d; i += 1
for (t0, d, r, q, cut, g, th) in prog_all:
    mx.music(t0, pad(chord(r, q, 48, 69), d + 2.0, 2.0, 2.5, cut, bright=5), g)
    mx.music(t0, bass(mf(r - 24 if r >= 60 else r - 12), d * 0.98, 0.35), 0.30)

# melodic layer per theme
for (t0, d, r, q, cut, g, th) in prog_all:
    notes = chord(r, q, 62, 81)
    if th in ('cold', 'fog'):     # sparse, soft piano-like notes
        for k in range(int(d / 2.7)):
            n = notes[(k * 3 + int(t0)) % len(notes)]; mx.music(t0 + 0.6 + k * 2.7, pluck(mf(n), 3.0, 0.35), 0.22, -0.2 + 0.4 * (k % 2))
    elif th in ('warm', 'hope'):  # music-box arpeggio
        for k in range(int(d / 0.75)):
            n = notes[(0, 2, 1, 3, 2, 1)[k % 6] % len(notes)]; mx.music(t0 + k * 0.75, kalimba(mf(n), 1.8), 0.17 if k % 2 else 0.22, 0.25 * (1 if k % 2 else -1))
    elif th in ('pulse', 'drama'):  # marimba ostinato on eighths at 92 bpm
        st = 60 / 92 / 2
        for k in range(int(d / st)):
            n = notes[(0, 1, 2, 1, 3, 2, 1, 2)[k % 8] % len(notes)]; mx.music(t0 + k * st, marimba(mf(n), 0.8), 0.10 if k % 2 else 0.14, 0.2 * (1 if k % 2 else -1))
    elif th in ('air', 'sea'):
        for k in range(int(d / 1.6)):
            n = notes[(k * 2) % len(notes)]; mx.music(t0 + 0.3 + k * 1.6, bell(mf(n), 2.4), 0.07, 0.3 * (1 if k % 2 else -1))

# soft pulse (kick + shaker) in the data chapters
beat = 60 / 92
for cid in ('data', 'coldwave', 'city'):
    t = S(cid) + 3.4
    while t < E(cid) - 1.5:
        mx.music(t, kick(0.35), 0.5)
        for j in range(2): mx.music(t + j * beat / 2, shaker(0.35 if j else 0.5), 0.4, 0.3)
        t += beat

# ---------------- transitions and hits ----------------
mx.sfx(CH['open']['titleAt'] - 0.4, whoosh(1.4, True, 0.5), 1)
mx.music(CH['open']['titleAt'], timp(46, 0.9, 4), 0.8)
mx.sfx(CH['open']['titleAt'] + 0.1, shimmer(2.5, 0.5, 86, 98, 10), 0.8, 0, 0.6)
mx.music(CH['open']['titleAt'], bell(mf(74), 4), 0.35); mx.music(CH['open']['titleAt'] + 0.05, bell(mf(81), 4), 0.22)
for c in TL['chapters']:
    if c.get('card'):
        mx.sfx(c['cardAt'] - 0.5, whoosh(1.3, True, 0.45), 1, -0.2)
        mx.sfx(c['cardAt'] + 0.4, thud(0.45, 48, 1.4), 1)
# reveals of numbers and charts
reveals = [A('data', 0), A('data', 2), A('data', 3), A('data', 4), A('global', 3), A('city', 4), A('city', 5), A('wd', 4), A('wd', 5),
           A('coldwave', 1), A('coldwave', 2), A('fog', 3), A('fog', 4), A('future', 1), A('future', 2), A('memory', 3)]
for r in reveals:
    mx.sfx(r + 0.2, sweep_noise(0.5, 2000, 6000, 0.25), 1, 0.2); mx.sfx(r + 0.65, click(0.5), 1, 0.1)
    mx.music(r + 0.65, bell(mf(86), 1.2), 0.12)
for k in range(4): mx.sfx(A('outro', 0) + 1.3 + k * 1.4, pop(0.5), 1, -0.3)
mx.sfx(A('outro', 2), pop(0.7), 1, 0.3); mx.sfx(A('outro', 3), clunk(0.4), 1, 0.3)
mx.music(D - 6, bell(mf(77), 5), 0.3); mx.music(D - 5.95, bell(mf(86), 5), 0.2)

# ---------------- ambience beds ----------------
def crackle(d, dens=9):
    out = np.zeros(int(SR * d))
    for _ in range(int(d * dens)):
        i = int(rng.uniform(0, d - 0.05) * SR); n = int(rng.uniform(0.003, 0.02) * SR); a = rng.uniform(0.2, 1)
        out[i:i + n] += bp(noise(n / SR + 0.001)[:n], 1500, 7000) * np.exp(-np.arange(n) / (n * 0.3)) * a
    return out + 0.25 * lp(noise(d), 300)
mx.bed(0, E('open'), wind, 0.35, 2, 2.5)
mx.bed(A('open', 2) - 0.5, A('open', 4) + 0.5, lambda d: crackle(d), 0.35, 1, 1.5)
mx.bed(S('memory'), A('memory', 2), lambda d: crackle(d, 6), 0.25, 1.2, 1.2)
mx.bed(S('city'), E('city'), lambda d: room(d) + 0.4 * rumble(d), 0.25, 2, 2)
mx.bed(A('wd', 3) - 0.3, E('wd'), wind, 0.55, 2, 2.5)
mx.bed(S('ocean'), A('ocean', 2), lambda d: lp(noise(d), 500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.12 * tt(d))), 0.3, 2, 2)
mx.bed(S('fog'), E('fog'), lambda d: wind(d) * 0.6 + 0.5 * rumble(d) * np.linspace(0.2, 1.2, len(tt(d))), 0.35, 2, 2)
mx.bed(S('life'), A('life', 2), lambda d: crackle(d, 6), 0.25, 1.2, 1.2)
mx.bed(A('life', 2), E('life'), lambda d: room(d) + 0.3 * rumble(d), 0.2, 1.5, 1.5)
mx.bed(S('outro'), D, wind, 0.25, 2, 3)
for k in range(10): mx.sfx(S('outro') + 2 + k * 2.6 + rng.uniform(0, 0.8), chirp(0.4), 1, rng.uniform(-0.7, 0.7))

# ---------------- optional recorded narration ----------------
VOICE = os.path.join(HERE, '..', 'build', 'voice.wav')
if os.path.exists(VOICE):
    from scipy.io import wavfile as wf
    sr, v = wf.read(VOICE); v = v.astype(float) / (32768 if v.dtype == np.int16 else 1)
    if v.ndim > 1: v = v.mean(1)
    if sr != SR: v = np.interp(np.arange(int(len(v) * SR / sr)) / SR, np.arange(len(v)) / sr, v)
    duck = np.ones(mx.N)
    for c in TL['chapters']:
        for l in c['lines']:
            a, b = int((l['a'] - 0.3) * SR), int((l['b'] + 0.4) * SR); duck[max(0, a):b] = 0.32
    duck = lp(duck, 3, 1); mx.MUS *= duck
    n = min(len(v), mx.N); mx.SFX[0, :n] += v[:n] * 1.6; mx.SFX[1, :n] += v[:n] * 1.6

mx.write(sys.argv[1] if len(sys.argv) > 1 else 'build/audio.wav', fade_out=2.0)
