#!/usr/bin/env python3
"""Pin a few words to times measured on the VAD Whisper pass, then re-spread their neighbours.

usage: pin_words.py src/words.json      (edits in place; run after align_script.py)
Each pin: (phrase as in the script, phrase's first-word start in seconds, near this time).
The 5 words before and 6 after a pin are re-interpolated by length so captions stay smooth.
"""
import json, sys
sys.path.insert(0, ".")
from build_timeline import norm

PINS = [
    ("Teesra tarika", 102.70, 102.4),
    ("Ek nayi Remotion composition", 449.48, 448.8),
    ("Sound design ke liye aapke paas", 523.70, 524.2),
    ("ElevenLabs", 536.64, 537.2),
    ("Markdown skill file", 588.05, 588.5),
    ("individual creator", 680.49, 680.9),
]

import re, subprocess
log = subprocess.run(["ffmpeg", "-v", "info", "-i", "../../assets/music/claude-editing-vo.mp3", "-af", "silencedetect=n=-35dB:d=0.15", "-f", "null", "-"], capture_output=True, text=True).stderr
SIL = list(zip([float(x) for x in re.findall(r"silence_start: ([0-9.]+)", log)], [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", log)]))
def onset(t):  # Whisper starts words inside the pause before them; the voice really starts where the pause ends
    for a, b in SIL:
        if a <= t < b:
            return round(b, 3)
    return t

p = sys.argv[1]
data = json.load(open(p, encoding="utf-8")); T = data["words"]
keys = [(i, norm(t["w"])) for i, t in enumerate(T) if norm(t["w"])]
for phrase, t_true, near in PINS:
    ph = [norm(x) for x in phrase.split() if norm(x)]
    hits = [keys[j][0] for j in range(len(keys)) if all(j + q < len(keys) and keys[j + q][1] == ph[q] for q in range(len(ph)))]
    i = min(hits, key=lambda k: abs(T[k]["s"] - near))
    t_true = onset(t_true)
    a, b = max(0, i - 6), min(len(T) - 1, i + 7)
    old = T[i]["s"]
    def spread(lo, hi, t0, t1):  # tokens lo..hi-1 laid out between t0 and t1 by length
        L = [max(1, len(T[k]["w"])) for k in range(lo, hi)]; tot = sum(L) or 1; acc = 0
        for k, l in zip(range(lo, hi), L):
            d = T[k]["e"] - T[k]["s"]
            T[k]["s"] = round(t0 + (t1 - t0) * acc / tot, 3); acc += l
            T[k]["e"] = round(min(T[k]["s"] + d, t0 + (t1 - t0) * acc / tot + 0.05), 3)
    ta, tb = T[a]["s"], T[b]["s"]
    if not (ta < t_true < tb):
        print("skip (outside window)", phrase); continue
    spread(a, i, ta, t_true); spread(i, b, t_true, tb)
    for sn in data.get("sentences", []):
        if abs(sn["s"] - old) < 0.02:
            sn["s"] = t_true
    print(f"{phrase:34s} {old:8.2f} -> {t_true:8.2f}")
json.dump(data, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
