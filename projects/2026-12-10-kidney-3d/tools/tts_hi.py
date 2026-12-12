# Hindi Kokoro voiceover: reads script.json, writes audio/vo.wav + audio/lines.json (exact start/dur per line).
#   tts_hi.py [voice] [speed]   defaults: hm_omega 1.05
import json, sys, os, shutil, tempfile, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro, EspeakConfig
import espeakng_loader
KIT = "/root/.claude/workspace/tools/external/artemnovitckii_claude-animation-skills/kit"
data = espeakng_loader.get_data_path()
if len(data) > 100:
    short = os.path.join(tempfile.gettempdir(), "kokoro-espeak-ng-data")
    if not os.path.exists(os.path.join(short, "phontab")):
        shutil.rmtree(short, ignore_errors=True); shutil.copytree(data, short)
    data = short
k = Kokoro(f"{KIT}/models/kokoro-v1.0.onnx", f"{KIT}/models/voices-v1.0.bin", espeak_config=EspeakConfig(lib_path=espeakng_loader.get_library_path(), data_path=data))
voice = sys.argv[1] if len(sys.argv) > 1 else "hm_omega"
speed = float(sys.argv[2]) if len(sys.argv) > 2 else 1.05
lines = json.load(open("script.json")); os.makedirs("audio", exist_ok=True)
out, t, meta, sr = [], 0.0, [], 24000
for i, line in enumerate(lines):
    s, sr = k.create(line, voice=voice, speed=speed, lang="hi")
    a = np.abs(s); idx = np.where(a > 0.01)[0]
    s = s[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.06 * sr)]
    meta.append({"i": i, "text": line, "start": round(t, 3), "dur": round(len(s) / sr, 3)})
    out.append(s)
    gap = 0.16 + (0.22 if i in (1, 2, 13) else 0)   # a beat after the hook, before the "but", after the 99%
    out.append(np.zeros(int(gap * sr), dtype=s.dtype)); t += len(s) / sr + gap
vo = np.concatenate(out); sf.write("audio/vo.wav", vo, sr)
json.dump(meta, open("audio/lines.json", "w"), ensure_ascii=False, indent=1)
print(f"{voice} {speed} total {len(vo)/sr:.2f}s")
for m in meta: print(m["i"], m["start"], m["dur"])
