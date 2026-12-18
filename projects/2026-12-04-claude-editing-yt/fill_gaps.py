#!/usr/bin/env python3
"""Re-transcribe the stretches Whisper skipped (or drifted into English) and merge them into one word list.

usage: fill_gaps.py <vo.mp3> <whisper.words.json> <out.json>
Writes {"words": [{"word", "start", "end"}]} sorted by time.
"""
import json, os, subprocess, sys, tempfile
from faster_whisper import WhisperModel

CORES = [(50.5, 57), (149.5, 183), (336, 372), (515, 545), (577, 606), (708, 737.44)]
PAD = 0.6


def main():
    vo, wj, outp = sys.argv[1:4]
    d = json.load(open(wj, encoding="utf-8"))
    old = [{"word": w["word"], "start": w["start"], "end": w["end"]} for s in d["segments"] for w in s["words"]]
    inside = lambda t: any(a <= t < b for a, b in CORES)
    words = [w for w in old if not inside(w["start"])]
    m = WhisperModel("/home/user/Project-47/tools/models/whisper-small-int8", device="cpu", compute_type="int8", cpu_threads=os.cpu_count() or 4)
    tmp = tempfile.mkdtemp()
    subs = []
    for a, b in CORES:  # split into <= 10 s pieces; long windows make whisper loop
        k = max(1, int((b - a) // 8 + (1 if (b - a) % 8 > 0.5 else 0)))
        step = (b - a) / k
        subs += [(round(a + i * step, 2), round(a + (i + 1) * step, 2)) for i in range(k)]
    for a, b in subs:
        s0 = max(0.0, a - PAD); dur = (b + PAD) - s0
        wav = os.path.join(tmp, f"w{int(a)}.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s0), "-t", str(dur), "-i", vo, "-ac", "1", "-ar", "16000", wav], check=True)
        segs, _ = m.transcribe(wav, language="hi", beam_size=5, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, temperature=0.0, max_new_tokens=70, no_repeat_ngram_size=3, repetition_penalty=1.25)
        got = 0
        for s in segs:
            for w in s.words:
                t = w.start + s0
                if a <= t < b:
                    words.append({"word": w.word, "start": round(t, 2), "end": round(w.end + s0, 2)}); got += 1
            print(f"[{s.start + s0:7.2f}-{s.end + s0:7.2f}] {s.text}", flush=True)
        print(f"-- core {a}-{b}: {got} words", flush=True)
    words.sort(key=lambda w: w["start"])
    json.dump({"words": words}, open(outp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("wrote", outp, len(words), "words")


if __name__ == "__main__":
    main()
