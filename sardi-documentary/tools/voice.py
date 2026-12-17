# Hindi narration with Kokoro TTS (voice hm_omega, the one used in the user's GPS videos).
#   gen       read src/voice.json, write one trimmed wav per line to build/vo/ and their lengths to build/vo/durations.json
#   assemble  place each line at its start in src/timeline.json and write build/voice.wav (44.1 kHz mono)
# Run with the Kokoro venv: ~/.cache/kokoro/venv/bin/python tools/voice.py gen|assemble
import sys, os, json
import numpy as np, soundfile as sf
from scipy.signal import resample_poly

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
VO = os.path.join(ROOT, 'build', 'vo'); os.makedirs(VO, exist_ok=True)
VOICE, SPEED, SR_OUT = os.environ.get('VOICE', 'hm_omega'), float(os.environ.get('SPEED', '1.08')), 44100
order = [c['id'] for c in json.load(open(os.path.join(ROOT, 'src', 'script.json')))['chapters']]
V = json.load(open(os.path.join(ROOT, 'src', 'voice.json')))['chapters']
lines = [l for cid in order for l in V[cid]]

def trim(x, sr, thr=0.012, pad=0.06):
    env = np.convolve(np.abs(x), np.ones(int(sr * 0.01)) / int(sr * 0.01), 'same')
    idx = np.where(env > thr)[0]
    if not len(idx): return x
    a, b = max(0, idx[0] - int(pad * sr)), min(len(x), idx[-1] + int(pad * sr))
    return x[a:b]

if sys.argv[1] == 'gen':
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.expanduser('~/.cache/kokoro/kokoro-v1.0.onnx'), os.path.expanduser('~/.cache/kokoro/voices-v1.0.bin'))
    only = set(int(i) for i in sys.argv[2:])  # optional: regenerate just these line numbers
    durs_path = os.path.join(VO, 'durations.json')
    durs = json.load(open(durs_path)) if only and os.path.exists(durs_path) else [0] * len(lines)
    for i, text in enumerate(lines):
        if only and i not in only: continue
        s, sr = k.create(text, voice=VOICE, speed=SPEED, lang='hi')
        s = trim(np.asarray(s, dtype=np.float32), sr)
        s = s / (np.sqrt(np.mean(s ** 2)) + 1e-9) * 0.09  # even loudness per line
        s = np.clip(s, -0.98, 0.98)
        sf.write(os.path.join(VO, f'{i:03d}.wav'), s, sr)
        durs[i] = round(len(s) / sr, 3); print(i, durs[i], flush=True)
    json.dump(durs, open(durs_path, 'w'))
    print('total speech', round(sum(durs), 1), 's in', len(lines), 'lines')
elif sys.argv[1] == 'assemble':
    TL = json.load(open(os.path.join(ROOT, 'src', 'timeline.json')))
    out = np.zeros(int((TL['duration'] + 1) * SR_OUT), dtype=np.float32); i = 0
    for c in TL['chapters']:
        for l in c['lines']:
            x, sr = sf.read(os.path.join(VO, f'{i:03d}.wav'), dtype='float32')
            x = resample_poly(x, 147, 80) if sr == 24000 else x
            a = int(l['a'] * SR_OUT); out[a:a + len(x)] += x[:len(out) - a]; i += 1
    sf.write(os.path.join(ROOT, 'build', 'voice.wav'), out, SR_OUT, subtype='PCM_16')
    print('voice.wav', round(len(out) / SR_OUT, 1), 's,', i, 'lines')
