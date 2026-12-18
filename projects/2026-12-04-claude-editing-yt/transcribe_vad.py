#!/usr/bin/env python3
"""Second Whisper pass for a long voice-over: VAD on, no carried-over context (stops skipping and drifting).

usage: transcribe_vad.py <audio> <out.json>   -> {"words": [{"word", "start", "end"}]}
"""
import json, os, sys
from faster_whisper import WhisperModel

audio, outp = sys.argv[1:3]
m = WhisperModel("/home/user/Project-47/tools/models/whisper-small-int8", device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)
segs, info = m.transcribe(audio, language="hi", beam_size=5, word_timestamps=True, condition_on_previous_text=False,
                          vad_filter=True, vad_parameters={"min_silence_duration_ms": 250, "speech_pad_ms": 120, "max_speech_duration_s": 12},
                          temperature=[0.0, 0.2, 0.4], compression_ratio_threshold=2.2, no_repeat_ngram_size=3, repetition_penalty=1.15)
words = []
for s in segs:
    print(f"[{s.start:7.2f}-{s.end:7.2f}] {s.text}", flush=True)
    for w in s.words:
        words.append({"word": w.word, "start": round(w.start, 3), "end": round(w.end, 3), "p": round(w.probability, 3)})
json.dump({"words": words}, open(outp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("wrote", outp, len(words))
