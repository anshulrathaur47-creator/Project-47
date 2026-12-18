"""usage: python3 words.py <audio.words.json>  -> one line per Whisper segment with word@start times (compact, for timing subtitles)"""
import json, sys
d = json.load(open(sys.argv[1]))
for s in d["segments"]:
    print(f"[{s['start']:.2f}-{s['end']:.2f}] " + " ".join(f"{w['word'].strip()}@{w['start']:.2f}" for w in s["words"]))
