#!/usr/bin/env python3
"""Check every cut / beat / slam time against what Whisper hears there.

usage: sync_report.py <whisper words.json> [src/checks.json] [audio]
For each check, finds where the phrase's first sounds really start near the planned time and prints the offset
(+ = voice comes later than the visual). Flags |offset| > 0.35 s or no match.
"""
import json, sys, difflib, re
sys.path.insert(0, ".")
from align_script import skel_dev, skel_rom

words = json.load(open(sys.argv[1], encoding="utf-8"))["words"]
checks = json.load(open(sys.argv[2] if len(sys.argv) > 2 else "src/checks.json", encoding="utf-8"))
ws = [(w["start"], skel_dev(w["word"]) if re.search(r"[ऀ-ॿ]", w["word"]) else skel_rom(w["word"])) for w in words]
# acoustic check (independent of Whisper): is the voice still silent when the visual lands?
import subprocess
audio = sys.argv[3] if len(sys.argv) > 3 else "../../assets/music/claude-editing-vo.mp3"
log = subprocess.run(["ffmpeg", "-v", "info", "-i", audio, "-af", "silencedetect=n=-35dB:d=0.15", "-f", "null", "-"], capture_output=True, text=True).stderr
sil = list(zip([float(x) for x in re.findall(r"silence_start: ([0-9.]+)", log)], [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", log)]))
def lead(t):
    for a, b in sil:
        if a <= t < b:
            return b - t
    return 0.0
bad = 0; offs = []
for c in checks:
    target = "".join(skel_rom(x) for x in c["phrase"].split())[:7]
    best = (0, None)
    for i, (st, sk) in enumerate(ws):
        if not (c["t"] - 1.5 <= st <= c["t"] + 1.5):
            continue
        cand = "".join(x for _, x in ws[i:i + 6])[: len(target)]
        r = difflib.SequenceMatcher(None, target, cand).ratio()
        if r > best[0] + 1e-9 or (abs(r - best[0]) < 1e-9 and best[1] is not None and abs(st - c["t"]) < abs(best[1])):
            best = (r, st - c["t"])
    r, off = best
    flag = "" if (r >= 0.55 and abs(off) <= 0.35) else ("  <-- NO MATCH" if r < 0.55 else "  <-- OFF")
    ld = lead(c["t"] + (-0.12 if c["what"].startswith("cut") else 0.06 if c["what"].startswith("beat") else 0.10))
    if ld > 0.3:
        flag += f"  <-- SILENT {ld:.2f}s"
    if flag:
        bad += 1
    if r >= 0.55:
        offs.append(off)
    print(f"{c['t']:7.2f}  {('%+.2f' % off) if off is not None else '  ?  '}  r={r:.2f}  {c['what']:22s} {c['phrase'][:34]}{flag}")
offs.sort()
print(f"\n{len(checks)} checks, {bad} flagged; median offset {offs[len(offs)//2]:+.2f}s" if offs else "no matches")
