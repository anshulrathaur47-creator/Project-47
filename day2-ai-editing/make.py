#!/usr/bin/env python3
"""Phone-wall reel: script.json -> spec.json -> Remotion render -> loudness-normalised mp4.

script.json:
  { "name": "...", "handle": "@you", "vo": "projects/<p>/vo.mp3", "music": "music/upbeat.mp3", "musicVol": 0.06,
    "lines":  [ { "at": [start, end], "roman": "Hinglish caption, *key* words in stars" }, ... ],
    "scenes": [ { "start": 0.0, "kind": "wall" }, { "start": 4.74, "kind": "nocrew", "tr": "whip" }, ... ] }
Scene kinds live in src/scenes.tsx; tr is whip | push | zoom | flash.
Usage: python3 make.py <script.json> [--frames 30,120] [--out exports/x.mp4]
"""
import argparse, json, os, re, shutil, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = HERE  # this project folder: vo paths and exports/ are relative to it
BROWSER = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"
MAX_WORDS = 4


def words_of(line):
    out, key = [], False
    for tok in line.replace("|", " ").split():
        st, en = tok.startswith("*"), tok.rstrip(",.!?:;").endswith("*")
        if st:
            key = True
        out.append((tok.replace("*", ""), key))
        if en:
            key = False
    return out


def build(script):
    phrases = []
    for line in script["lines"]:
        s, e = line["at"]
        ws = words_of(line["roman"])
        timed = []
        if "ws" in line:  # explicit word start times (Whisper)
            st = line["ws"]; assert len(st) == len(ws), (line["roman"], len(st), len(ws))
            for i, (w, k) in enumerate(ws):
                timed.append({"t": w, "s": st[i], "e": st[i + 1] if i + 1 < len(st) else e, **({"k": True} if k else {})})
        else:
            wts = [max(2, len(re.sub(r"[^A-Za-z0-9]", "", w))) + 1.5 for w, _ in ws]
            tot, t = sum(wts), s
            for (w, k), wt in zip(ws, wts):
                d = (e - s) * wt / tot
                timed.append({"t": w, "s": round(t, 3), "e": round(t + d, 3), **({"k": True} if k else {})})
                t += d
        # "|" in the line forces a phrase break; otherwise chunks of at most MAX_WORDS, preferring a cut after punctuation
        if "|" in line["roman"]:
            sizes = [len(words_of(part)) for part in line["roman"].split("|")]
            i0 = 0
            for n in sizes:
                if n:
                    phrases.append({"words": timed[i0:i0 + n]}); i0 += n
            continue
        while timed:
            if len(timed) <= MAX_WORDS:
                phrases.append({"words": timed}); break
            cut = MAX_WORDS
            for i in range(MAX_WORDS, 1, -1):
                if timed[i - 1]["t"][-1] in ",.?!:":
                    cut = i; break
            if len(timed) - cut == 1:
                cut -= 1
            phrases.append({"words": timed[:cut]}); timed = timed[cut:]
    return phrases


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script"); ap.add_argument("--frames"); ap.add_argument("--out")
    a = ap.parse_args()
    script = json.load(open(a.script))
    work = os.path.dirname(os.path.abspath(a.script))
    name = script.get("name", os.path.basename(work))
    vo = os.path.join(ROOT, script["vo"]) if not os.path.isabs(script["vo"]) else script["vo"]
    os.makedirs(os.path.join(HERE, "public", "reel"), exist_ok=True)
    vo_pub = f"reel/{name}{os.path.splitext(vo)[1]}"
    shutil.copy(vo, os.path.join(HERE, "public", vo_pub))
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", vo]).decode())
    spec = {"handle": script.get("handle", "@anshul_rathaur47"), "duration": script.get("duration", round(dur + 1.2, 2)), "vo": vo_pub,
            "music": script.get("music", "music/upbeat.mp3"), "musicVol": script.get("musicVol", 0.06),
            "phrases": build(script), "scenes": script["scenes"]}
    sp = os.path.join(work, "phonewall.spec.json")
    json.dump(spec, open(sp, "w"), ensure_ascii=False, indent=1)
    print(f"spec: {len(spec['scenes'])} scenes, {len(spec['phrases'])} phrases, {spec['duration']} s")
    env = dict(os.environ, REMOTION_BROWSER=BROWSER)
    if a.frames:
        os.makedirs(os.path.join(work, "stills"), exist_ok=True)
        for f in a.frames.split(","):
            subprocess.run(["npx", "remotion", "still", "src/index.ts", "PhoneWall", os.path.join(work, "stills", f"p_{int(f):04d}.png"), f"--frame={f}",
                            f"--props={sp}", f"--browser-executable={BROWSER}"], cwd=HERE, env=env, check=True, stdout=subprocess.DEVNULL)
        return
    raw = os.path.join(work, "_render.mp4")
    subprocess.run(["npx", "remotion", "render", "src/index.ts", "PhoneWall", raw, f"--props={sp}", "--concurrency=4", f"--browser-executable={BROWSER}", "--timeout=180000"],
                   cwd=HERE, env=env, check=True)
    out = a.out or os.path.join(ROOT, "exports", f"{name}.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-maxrate", "9M", "-bufsize", "18M", "-pix_fmt", "yuv420p",
                    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", out], check=True)
    os.remove(raw)
    print("wrote", out)


if __name__ == "__main__":
    main()
