# Sound for the reel: the user's own voiceover, with light sound effects on the picture's cues underneath.
# usage: ./py audio/audio.py build/audio.wav
import sys, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audiolib import *

B = beats(); cue = B['cues']; D = B['duration']
VOICE = '/root/.claude/uploads/f8fe0507-64ab-5222-9355-1e12e61816d7/cf3d51bc-ReelAudio-16334.mp3'
mx = Mix(D)
# whoosh on every whip between stations
for k in ['bars', 'program', 'price', 'steps', 'comment']: mx.sfx(cue[k] - 0.12, whoosh(0.45, True, 0.5), 1, 0.2)
mx.sfx(cue['lid-pop'], pop(0.9), 1); mx.sfx(cue['lid-pop'] + 0.3, shimmer(1.4, 0.35), 1, 0.2)
mx.sfx(cue['free'], pop(0.7), 1, -0.2)
mx.sfx(cue['bar-grow'], powerup(1.3, 0.35), 1); mx.sfx(cue['bar-grow'] + 1.0, bell(mf(84), 1.5), 0.25)
mx.sfx(cue['limit-gone'], pop(1.0), 1, 0.3)
for i in range(3): mx.sfx(cue['program'] + 0.9 + i * 0.12, click(0.35), 1, -0.3)
for i in range(10): mx.sfx(cue['program'] + 1.2 + i * 0.14, click(0.2), 1, -0.3)
mx.sfx(cue['open-source'], pop(0.6), 1)
for i in range(3): mx.sfx(cue['form'] + 0.3 + i * 0.4, bell(mf(79 + i * 4), 0.6), 0.22, 0.3)
for s in range(6):
    a = cue['price'] + 0.3 if s == 0 else cue['six-months'] + 0.2 + (s - 1) * 0.3
    for i in range(6): mx.sfx(a + i * 0.06 + 0.2, bell(mf(96 + (i % 3)), 0.25), 0.12, -0.4 + s * 0.15)
mx.sfx(cue['zero'], thud(0.7, 70, 0.5), 1); mx.sfx(cue['zero'] + 0.05, pop(0.8), 1)
for i in range(3): mx.sfx(cue['steps'] + 0.4 + i * 0.35, boing(200 + i * 60, 0.35, 0.3), 1, 0.2)
for i in range(3): mx.sfx(cue['climb'] + 0.7 + i * 0.7, step('grass', 0.4), 1)
mx.sfx(cue['guide'] + 0.45, pop(0.6), 1)
mx.sfx(cue['comment'], pop(0.8), 1, -0.2); mx.sfx(cue['comment'] + 0.65, bell(mf(88), 0.8), 0.25)
mx.sfx(cue['dm'] + 0.65, bell(mf(91), 0.6), 0.22, 0.3)
mx.sfx(cue['follow'], pop(0.8), 1, -0.3); mx.sfx(cue['follow'] + 1.25, shimmer(1.2, 0.3), 1, 0.3)

N = int(D * SR)
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', VOICE, '-ac', '2', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.int16).reshape(-1, 2).T.astype(float) / 32768
voice = np.zeros((2, N)); voice[:, :min(N, v.shape[1])] = v[:, :N]
fx = mx.SFX[:, :N]; fx = fx / (np.abs(fx).max() + 1e-9)
mix = voice / (np.abs(voice).max() + 1e-9) * 0.9 + fx * 0.22      # effects sit well under the voice
fo = int(0.4 * SR); mix[:, -fo:] *= np.linspace(1, 0, fo)
mix /= max(1.0, np.abs(mix).max() / 0.98)
wavfile.write(sys.argv[1] if len(sys.argv) > 1 else 'build/audio.wav', SR, (mix.T * 32000).astype(np.int16))
print('wrote audio', mix.shape[1] / SR)
