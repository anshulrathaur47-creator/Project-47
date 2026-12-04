#!/usr/bin/env python3
"""Align the Roman-Hinglish script to Whisper's Devanagari word timings.

Both sides are reduced to a consonant skeleton (Devanagari transliterated, Roman vowels dropped),
matched with difflib, and each script word gets the time of its first matched character.
usage: align_script.py <script.txt> <whisper.words.json> <out.json> [audio, to snap sentence starts to pauses]
Spoken parts of the script: VOICEOVER paragraphs, the numbered points and the EXACT PROMPT quotes.
"""
import difflib, json, re, subprocess, sys

DEV = {
    "क": "k", "ख": "k", "ग": "g", "घ": "g", "ङ": "n", "च": "c", "छ": "c", "ज": "j", "झ": "j", "ञ": "n",
    "ट": "t", "ठ": "t", "ड": "d", "ढ": "d", "ण": "n", "त": "t", "थ": "t", "द": "d", "ध": "d", "न": "n",
    "प": "p", "फ": "p", "ब": "b", "भ": "b", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "s",
    "ष": "s", "स": "s", "ह": "h", "ळ": "l", "क़": "k", "ख़": "k", "ग़": "g", "ज़": "j", "ड़": "r", "ढ़": "r", "फ़": "p",
}
AUDIO = None
NUKTA = "\u093c"


def skel_dev(w: str) -> str:
    out = []
    w = w.replace(NUKTA, "")
    for ch in w:
        if ch in DEV:
            out.append(DEV[ch])
        elif "0" <= ch <= "9":
            out.append(ch)
    return "".join(out)


def skel_rom(w: str) -> str:
    w = w.lower()
    w = re.sub(r"[^a-z0-9]", "", w)  # lower-case letters only from here; C is a placeholder for ch
    for a, b in (("ch", "C"), ("sh", "s"), ("kh", "k"), ("gh", "g"), ("th", "t"), ("dh", "d"), ("bh", "b"), ("ph", "p"), ("jh", "j")):
        w = w.replace(a, b)
    w = w.replace("c", "k").replace("C", "c").replace("q", "k").replace("x", "ks").replace("f", "p").replace("w", "v").replace("z", "j")
    w = re.sub(r"[aeiou]", "", w)
    # an h right after a consonant is aspiration
    w = re.sub(r"(?<=[bcdgjkptsrlmn])h", "", w)
    return w


def spoken_text(script: str) -> list:
    """Return spoken sentences in order: [{'sec': section title, 'text': ...}]"""
    out, sec, mode = [], "", None
    for raw in script.splitlines():
        line = raw.strip()
        m = re.match(r"^(\d\d:\d\d) - (\d\d:\d\d) \| (.+)$", line)
        if m:
            sec = m.group(3).strip(); mode = None; continue
        if not line or line.startswith("====") or line.startswith("[VISUAL]") or line.startswith("[SFX]") or line.startswith("[ON-SCREEN") or line.startswith("- ") and mode != "vo":
            if line.startswith("[EXACT PROMPT"):
                pass
            continue
        if line.startswith("VOICEOVER:"):
            mode = "vo"; continue
        if line.startswith("[EXACT PROMPT"):
            mode = "prompt"; continue
        if mode in ("vo", "prompt"):
            for s in re.split(r"(?<=[.?!])\s+", line):
                s = s.strip().strip('"')
                if s:
                    out.append({"sec": sec, "text": s, "prompt": mode == "prompt"})
            if mode == "prompt":
                mode = "vo"
    return out


def main():
    global AUDIO
    script, wj, outp = sys.argv[1:4]
    AUDIO = sys.argv[4] if len(sys.argv) > 4 else None
    sents = spoken_text(open(script, encoding="utf-8").read())
    def load_words(path):
        raw = json.load(open(path, encoding="utf-8"))
        ws = raw.get("words", raw.get("segments")) if isinstance(raw, dict) else raw
        if ws and "words" in ws[0]:
            # words from sparse segments (few words over a long span) have unreliable times
            ws = [w for seg in ws if len(seg["words"]) / max(0.1, seg["end"] - seg["start"]) >= 1.2 for w in seg["words"]]
        return [w for w in ws if (w.get("end", w.get("e")) - w.get("start", w.get("s"))) <= 1.2]
    # several transcripts: the first is primary, later ones only fill stretches the first has no words in
    files = wj.split(",")
    words = load_words(files[0])
    for extra in files[1:]:
        have = sorted(w.get("start", w.get("s")) for w in words)
        import bisect
        def covered(t):
            i = bisect.bisect_left(have, t - 1.5)
            return i < len(have) and have[i] <= t + 1.5
        words += [w for w in load_words(extra) if not covered(w.get("start", w.get("s")))]
    words.sort(key=lambda w: w.get("start", w.get("s")))
    wchars, wtime = [], []
    for w in words:
        t = w.get("word", w.get("w", ""))
        if re.search(r"(.)\1{4,}", t):  # whisper hallucination loop
            continue
        s, e = w.get("start", w.get("s")), w.get("end", w.get("e"))
        n = skel_dev(t) if re.search(r"[\u0900-\u097F]", t) else skel_rom(t)
        for k, c in enumerate(n):
            wchars.append(c)
            wtime.append(s + (e - s) * k / max(1, len(n)))
    toks, lchars, owner = [], [], []
    for si, s in enumerate(sents):
        for tok in s["text"].split():
            toks.append({"w": tok, "si": si})
            for c in skel_rom(tok):
                lchars.append(c); owner.append(len(toks) - 1)
    sm = difflib.SequenceMatcher(None, lchars, wchars, autojunk=False)
    l2w = [None] * len(lchars)
    for a, b, n in sm.get_matching_blocks():
        if n < 3:  # tiny blocks are mostly chance matches
            continue
        for k in range(n):
            l2w[a + k] = b + k
    tt = [None] * len(toks)
    for ci, ti in enumerate(owner):
        if tt[ti] is None and l2w[ci] is not None:
            tt[ti] = wtime[l2w[ci]]
    # drop anchors that go back in time
    hi = -1.0
    for i in range(len(tt)):
        if tt[i] is not None:
            if tt[i] < hi:
                tt[i] = None
            else:
                hi = tt[i]
    # interpolate unknowns by spoken length (TTS pace is even), counting only voiced time
    wt = [len(skel_rom(t["w"])) + 1 for t in toks]
    cum = [0]
    for x in wt:
        cum.append(cum[-1] + x)
    sil = []
    if AUDIO:
        log = subprocess.run(["ffmpeg", "-v", "info", "-i", AUDIO, "-af", "silencedetect=n=-35dB:d=0.18", "-f", "null", "-"], capture_output=True, text=True).stderr
        st = [float(x) for x in re.findall(r"silence_start: ([0-9.]+)", log)]; en = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", log)]
        sil = list(zip(st, en))
    grid = [i * 0.01 for i in range(int((max(wtime) + 30) * 100))]
    voiced = [1.0] * len(grid)
    for a, b in sil:
        for g in range(int(a * 100), min(len(grid), int(b * 100))):
            voiced[g] = 0.0
    S = [0.0]
    for v in voiced[:-1]:
        S.append(S[-1] + v * 0.01)
    Sf = lambda t: S[min(len(S) - 1, max(0, int(t * 100)))]
    def Sinv(x):
        lo, hi = 0, len(S) - 1
        while lo < hi:
            mid = (lo + hi) // 2
            if S[mid] < x: lo = mid + 1
            else: hi = mid
        return lo / 100
    known = [i for i, v in enumerate(tt) if v is not None]
    rate = (Sf(tt[known[-1]]) - Sf(tt[known[0]])) / max(1, cum[known[-1]] - cum[known[0]])
    # outliers: anchors whose voiced position disagrees with their neighbours by > 2 s
    for _ in range(3):
        off = {i: Sf(tt[i]) - cum[i] * rate for i in known}
        keep = []
        for n_, i in enumerate(known):
            nb = [off[k] for k in known[max(0, n_ - 12): n_ + 13] if k != i]
            nb.sort()
            med = nb[len(nb) // 2] if nb else off[i]
            if abs(off[i] - med) <= 2.0:
                keep.append(i)
            else:
                tt[i] = None
        known = keep
    for i in range(len(toks)):
        if tt[i] is None:
            a = max([k for k in known if k < i], default=None); b = min([k for k in known if k > i], default=None)
            if a is None: tt[i] = Sinv(Sf(tt[b]) - rate * (cum[b] - cum[i]))
            elif b is None: tt[i] = Sinv(Sf(tt[a]) + rate * (cum[i] - cum[a]))
            else: tt[i] = Sinv(Sf(tt[a]) + (Sf(tt[b]) - Sf(tt[a])) * (cum[i] - cum[a]) / max(1, cum[b] - cum[a]))
    # snap sentence starts to the end of a nearby pause
    if sil:
        ends = [b for a, b in sil]
        first = {}
        for i, t in enumerate(toks):
            first.setdefault(t["si"], i)
        for si, i in first.items():
            near = [x for x in ends if tt[i] - 0.9 <= x <= tt[i] + 0.6]
            if near:
                tt[i] = min(near, key=lambda x: abs(x - tt[i])) - 0.03
        # phrase starts (after a comma, dash, colon) snap to the nearest speech onset too
        starts = set(first.values())
        for i in range(1, len(toks)):
            if i in starts:
                continue
            prev = toks[i - 1]["w"]
            if prev.endswith((",", ":", ";", "—")) or prev in ("—", "-") or toks[i]["w"] in ("—",):
                near = [x for x in ends if tt[i] - 0.45 <= x <= tt[i] + 0.55]
                if near:
                    tt[i] = min(near, key=lambda x: abs(x - tt[i])) - 0.03
    tt = [max(0.0, x) for x in tt]
    for i in range(1, len(tt)):
        tt[i] = max(tt[i], tt[i - 1] + 0.02)
    end_all = max(tt[-1] + 0.5, words[-1].get("end", words[-1].get("e")) if words else 0)
    if AUDIO:
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", AUDIO], capture_output=True, text=True).stdout)
        tail = [a for a, b in sil if b >= dur - 0.05]  # trailing silence
        end_all = max(tt[-1] + 0.5, tail[0] if tail else dur)
    for i, t in enumerate(toks):
        t["s"] = round(tt[i], 2); t["e"] = round(tt[i + 1] if i + 1 < len(tt) else end_all, 2)
    # per-sentence match quality
    match = [0] * len(sents); total = [0] * len(sents)
    for ci, ti in enumerate(owner):
        si = toks[ti]["si"]; total[si] += 1; match[si] += l2w[ci] is not None
    out = {"words": toks, "sentences": [{**s, "s": next(t["s"] for t in toks if t["si"] == i), "e": [t["e"] for t in toks if t["si"] == i][-1], "q": round(match[i] / max(1, total[i]), 2)} for i, s in enumerate(sents)]}
    json.dump(out, open(outp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    for i, s in enumerate(out["sentences"]):
        print(f"{s['s']:7.2f}-{s['e']:7.2f} q{s['q']:.2f} [{s['sec'][:14]}] {s['text'][:70]}")


if __name__ == "__main__":
    main()
