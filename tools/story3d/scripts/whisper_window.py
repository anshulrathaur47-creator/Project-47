import sys, json
from faster_whisper import WhisperModel
m = WhisperModel("/home/user/Project-47/tools/models/whisper-small-int8", device="cpu", compute_type="int8")
prompt = None
for beam in (5,):
    segs, info = m.transcribe(sys.argv[1], language="hi", beam_size=beam, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, temperature=0)
    off = float(sys.argv[2])
    out = []
    for s in segs:
        print(f"[{s.start+off:6.2f} -> {s.end+off:6.2f}] {s.text}")
        out.append({"start": s.start+off, "end": s.end+off, "text": s.text, "words": [{"w": w.word, "s": round(w.start+off,2), "e": round(w.end+off,2)} for w in s.words]})
    json.dump(out, open(sys.argv[3], "w"), ensure_ascii=False, indent=1)
