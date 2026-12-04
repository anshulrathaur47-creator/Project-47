#!/usr/bin/env python3
"""Build src/timeline.json (scenes, captions, chapters, SFX cues) from the aligned script words.

usage: build_timeline.py [src/words.json] [vo_seconds]
Each scene starts on a phrase from the script; beats are phrases inside that scene (local seconds),
or literal numbers. Run after align_script.py.
"""
import json, re, sys

WORDS = sys.argv[1] if len(sys.argv) > 1 else "src/words.json"
VO = float(sys.argv[2]) if len(sys.argv) > 2 else 737.44
TAIL = 9.0  # end screen after the voice-over
C = dict(orange="#ff8a3d", cyan="#39d0ff", violet="#a78bfa", green="#3ddc84", red="#ff4d5e", yellow="#ffd84a")

P1 = ("public/ folder mein maujood raw.mp4 ko analyze karo. Pehle Whisper se word-level timestamps nikalo aur FFmpeg se audio waveform check karo. "
      "0.4 second se lambi saari silence hata do. Jahan maine koi line repeat ki hai ya atak gaya hoon, wahan sirf aakhiri aur sabse clean take rakho. "
      "Har cut ke aage aur peeche 50 millisecond ka buffer aur smooth audio crossfade lagao taaki awaaz kate nahi. Aur final clean video ko public/clean.mp4 mein save kar do.")
P2 = ("Ek nayi Remotion composition banao jiska resolution 1920x1080 aur frame rate 30 fps ho. Base video public/clean.mp4 rakho. "
      "Shuru ke 3 second mein ek modern dark-theme title card animate karo. Poori video mein center-bottom par bold Hinglish word-by-word captions lagao, "
      "jisme bola ja raha shabd bright yellow color mein highlight ho. Har 5 second par halka smooth zoom in aur zoom out effect daalo. "
      "Aur timestamp 1:10 par public/demo.png ko split screen mein 4 second ke liye dikhao.")

END = "END"  # replaced by the local time the voice-over ends
SPEC = [
    ("HookSplit", None, ["Aaj ki tareekh mein aap sirf", "Claude AI se apni", "cuts lagate", "silence hatate", "caption type", "zamana badalne"], {}, None),
    ("Capabilities", "Ji haan", ["silence aur galat", "word-by-word viral", "smooth zoom", "animated title", "final MP4", "ye sab kuch Claude"], {}, "whip"),
    ("Title", "Toh hello dosto", ["swagat hai"], {}, "flash"),
    ("Agenda", "Is 10 minute", ["Poora setup", "kaun se tools", "exact prompts", "sound design", "galtiyan"], {}, "cube"),
    ("Chapter", "Sabse pehle ek bahut", [], {"n": "01", "title": "Claude editing ke *4 real* tarike", "sub": "pehle ek myth todte hain", "color": C["violet"], "hue": "violet"}, "zoom"),
    ("Myth", "Bahut saare log", ["Nahi bhai"], {}, "glitch"),
    ("FourWays", "Aaj ki tareekh mein Claude se video editing karne", [], {}, "swipe"),
    ("Way", "Pehla tarika", ["raw video ek folder", "khud commands chalakar"], {"i": 0}, "whip"),
    ("Way", "Doosra aur sabse powerful", ["Remotion ek", "coding aane"], {"i": 1}, "cube"),
    ("Way", "Teesra tarika", ["AutoEdit", "rough cut bana"], {"i": 2}, "swipe"),
    ("Way", "Aur chautha tarika", ["text, charts", "MP4 mein export"], {"i": 3}, "whip"),
    ("FourWays", "Is video mein hum jis workflow", [999, 999, 999, 999, "wo hai Claude Code"], {}, "zoom"),
    ("Pipeline", "kyunki ye sabse zyada", ["sabse zyada control", "YouTube long video", "editing speed"], {}, "iris"),
    ("Chapter", "Toh chaliye ab aate hain complete setup", [], {"n": "02", "title": "Complete *setup*", "sub": "5 cheezein + 6 commands", "color": C["green"], "hue": "green"}, "zoom"),
    ("Checklist", "Aapko apne computer par", ["Number 1", "Number 2", "Number 3", 999, 999], {}, "glitch"),
    ("Commands", "Windows par aap terminal", ["winget install", "brew install"], {"label": "FFmpeg install: *1 minute*", "cmds": [["winget install Gyan.FFmpeg", "✓ FFmpeg installed  (Windows)"], ["brew install ffmpeg", "✓ ffmpeg installed  (Mac)"]]}, "whip"),
    ("Checklist", "Number 4, Local Whisper", [-9, -9, -9, 0.3, "Aur number 5"], {}, "swipe"),
    ("Commands", "Apne terminal mein \"npm install", ["npm install -g", "sirf claude likhkar"], {"label": "Claude Code *install*", "cmds": [["npm install -g @anthropic-ai/claude-code", "added 1 package ✓"], ["claude", [["✻ Welcome to Claude Code", "out"], ["✓ Logged in", "ok"]]]]}, "cube"),
    ("Commands", "Ab project kaise banana hai", ["khaali folder banao", "npx create-video", "cd my-video"], {"label": "Remotion project *banao*", "title": "~ — zsh", "cmds": [["mkdir videos && cd videos", ""], ["npx create-video --yes --blank my-video", [["Creating project…", "dim"], ["✓ my-video ready", "ok"]]], ["cd my-video", ""]]}, "glitch"),
    ("Commands", "Aur ab aata hai sabse important step", ["Command hai", "andaza nahi"], {"label": "Sabse *important* step", "warn": "⚠️ Zyada tar log ye miss karte hain", "chip": "Claude andaza nahi lagata → sateek code ✓", "cmds": [["npx remotion skills add", [["✓ animations & timing", "ok"], ["✓ captions", "ok"], ["✓ audio & video", "ok"], ["✓ rendering rules", "ok"]]]]}, "zoom"),
    ("Studio", "Iske baad ek terminal mein", ["doosre terminal mein", "AI editing studio"], {}, "iris"),
    ("Chapter", "Ab setup ho gaya hai", ["silence removal", "bad takes"], {"n": "03", "title": "Step 1: *Raw footage* safai", "sub": "silence & bad takes cutting", "color": C["cyan"], "hue": "cyan", "chips": ["Silence removal", "Bad takes"]}, "zoom"),
    ("Silence", "Maan lo aapne 10 minute", ["atak gaye", "sannata hai"], {}, "whip"),
    ("ProTip", "Ab yahan ek bahut bada pro tip", ["Iska solution"], {}, "glitch"),
    ("Prompt", "Toh Claude Code mein aapko", ["public/ folder mein maujood", "Jaise hi aap ye prompt", "Claude khud script"],
     {"n": "1", "text": P1, "hl": ["Whisper", "waveform", "0.4 second", "sabse clean take", "50 millisecond", "crossfade", "public/clean.mp4"],
      "steps": ["Script likh raha hai…", "Whisper: word timestamps", "Waveform + silence > 0.4 s", "Bad takes ki list", "FFmpeg cuts + 50 ms crossfade", "public/clean.mp4 saved"]}, "swipe"),
    ("Disable", "Aur haan, agar aap already", ["delete karne ke bajay", "AutoEdit Creator Mode", "video-use tool", "disable kar deta"], {}, "cube"),
    ("Chapter", "Chaliye, ab aapki clean rough cut", ["motion graphics", "dynamic captions", "zooms aur", "B-roll overlays"], {"n": "04", "title": "Step 2: *Motion graphics*", "sub": "captions · zooms · overlays", "color": C["orange"], "chips": ["Motion graphics", "Dynamic captions", "Zooms", "B-roll overlays"]}, "zoom"),
    ("Frames", "Yahan par kaam aata hai Remotion", ["Remotion har frame", "Remotion skills ki wajah"], {}, "iris"),
    ("Features", "Ab dekho aap Claude se", ["Word-by-word animated", "Dynamic punch-in", "Animated lower thirds", "B-roll aur screen"], {}, "whip"),
    ("Prompt", "Iske liye Claude Code mein aap", ["Ek nayi Remotion composition", "Claude kuch hi second", "Claude kuch hi second"],
     {"n": "2", "text": P2, "hl": ["1920x1080", "30 fps", "title card", "word-by-word captions", "bright yellow", "zoom in aur zoom out", "split screen"],
      "steps": ["Composition 1920×1080 · 30 fps", "Title card (0–3 s)", "Word-by-word captions", "Zoom every 5 s", "demo.png @ 1:10 split"]}, "glitch"),
    ("LiveTweak", "Ab bas apne browser mein", ["captions ko 80 pixel"], {}, "cube"),
    ("Compare", "Ab visuals toh ekdam kamaal", ["professional nahi lagti"], {"head": "Audio feeka = video *amateur*"}, "flash"),
    ("Chapter", "Toh ab aate hain Step 3", ["sound effects", "background music", "custom Claude editing skill"], {"n": "05", "title": "Step 3: *Sound* + Skill", "sub": "SFX · music · custom editing skill", "color": C["violet"], "hue": "violet", "chips": ["SFX", "Background music", "Custom skill"]}, "zoom"),
    ("Sound", "Sound design ke liye aapke paas", ["Ab Claude ko bas itna", "auto-duck", "ElevenLabs"], {}, "swipe"),
    ("Compare", "Aur ab suno is poori video", ["reusable editing skill"], {"head": "Sabse powerful *hack* 🔥", "left": ["🔁", "Har baar same prompts", "time waste"], "right": ["🧠", "Reusable skill", "ek baar likho"]}, "glitch"),
    ("Skill", "Iska matlab ye hai ki jab", ["Markdown skill file", "Ab agli baar"], {}, "cube"),
    ("Chapter", "Ab aate hain Step 4", [], {"n": "06", "title": "Step 4: *Render* + Export", "sub": "final MP4", "color": C["green"], "hue": "green"}, "zoom"),
    ("Render", "Jab Remotion Studio mein sab kuch perfect", ["Kuch hi der mein"], {}, "whip"),
    ("Chapter", "Lekin video khatam karne se pehle", ["4 common mistakes"], {"n": "⚠", "title": "*4 common* mistakes", "sub": "time aur mehnat dono bachao", "color": C["red"], "hue": "red", "chips": ["Reality check"]}, "glitch"),
    ("Mistake", "Mistake 1", ["pehle chhota hissa", "Remotion Lambda"], {"n": 1, "title": "4K / lambi video seedha laptop par render", "pts": ["Pehle chhota 1080p test render", "Bade projects → Remotion Lambda (cloud)"]}, "whip"),
    ("Mistake", "Mistake 2", ["spelling", "timing ek baar"], {"n": 2, "title": "AI par aankh band karke bharosa", "pts": ["Hinglish captions ki spelling check karo", "Comedy / emotional timing khud dekho"]}, "cube"),
    ("Mistake", "Mistake 3", ["individual creator", "badi agency"], {"n": 3, "title": "Licensing ignore karna", "pts": ["Individual / ≤ 3 log → Remotion free", "Agency / client work → company license"]}, "swipe"),
    ("Mistake", "Mistake 4", ["Talking-head YouTube", "cinematic travel"], {"n": 4, "title": "Har video mein AI ghusana", "pts": ["Talking head, tutorials, podcasts, Shorts → Claude ✓", "Cinematic / multi-cam → Premiere / DaVinci hybrid"]}, "glitch"),
    ("Recap", "Toh dosto, ye tha", ["exact prompts", "terminal commands", "skill template"], {}, "iris"),
    ("Outro", "toh neeche comment box", ["CLAUDE EDIT", "like kar dena", "subscribe kar lo", END, "subscribe kar lo"], {}, "zoom"),
]
TR_SFX = {"whip": ("whip-pan", -6), "swipe": ("swoosh-reverse", -6), "zoom": ("whoosh-deep", -5), "cube": ("whoosh-fast", -5),
          "glitch": ("glitch", -9), "iris": ("camera-shutter", -6), "flash": ("boom-hit", -9)}


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower())


def main():
    data = json.load(open(WORDS, encoding="utf-8"))
    toks, sents = data["words"], data["sentences"]
    keys = [(i, norm(t["w"])) for i, t in enumerate(toks)]
    keys = [(i, k) for i, k in keys if k]

    def find(phrase, start_tok):
        ph = [norm(x) for x in phrase.split() if norm(x)]
        for j in range(len(keys)):
            if keys[j][0] < start_tok:
                continue
            if all(j + q < len(keys) and keys[j + q][1] == ph[q] for q in range(len(ph))):
                return keys[j][0]
        raise SystemExit(f"phrase not found after token {start_tok}: {phrase!r}")

    scenes, cur, tr_cycle = [], 0, ["whip", "cube", "swipe", "glitch", "zoom", "iris"]
    for n, (c, at, beats, p, tr) in enumerate(SPEC):
        ti = 0 if at is None else find(at, cur)
        s = 0.0 if at is None else max(0.0, toks[ti]["s"] - 0.25)
        cur = ti
        scenes.append({"c": c, "s": round(s, 2), "ti": ti, "beats": beats, "p": p, "tr": tr or tr_cycle[n % len(tr_cycle)]})
    total = round(VO + TAIL, 2)
    for i, sc in enumerate(scenes):
        sc["e"] = scenes[i + 1]["s"] if i + 1 < len(scenes) else total
        b = []
        for x in sc.pop("beats"):
            if x == END:
                b.append(round(VO + 0.6 - sc["s"], 2))
            elif isinstance(x, (int, float)):
                b.append(x)
            else:
                b.append(round(toks[find(x, sc["ti"])]["s"] - sc["s"], 2))
        sc["b"] = b
        sc.pop("ti")

    # captions: script words grouped into short lines; skip the typed prompts
    caps = []
    for si, s in enumerate(sents):
        if s.get("prompt"):
            continue
        ws = [t for t in toks if t["si"] == si]
        chunk = []
        for k, t in enumerate(ws):
            w = t["w"].strip('"“”').rstrip(",;:")
            if not w or w in "—-":
                continue
            chunk.append({"w": w, "s": t["s"], "e": t["e"]})
            if len(chunk) >= 6 or k == len(ws) - 1 or (chunk[-1]["e"] - chunk[0]["s"] > 2.8) or w.endswith((".", "?", "!")):
                caps.append({"s": chunk[0]["s"], "e": min(chunk[-1]["e"], chunk[-1]["s"] + 0.9), "w": [{"w": x["w"].rstrip("."), "s": x["s"]} for x in chunk]})
                chunk = []
    for i in range(len(caps) - 1):
        caps[i]["e"] = round(min(caps[i]["e"], caps[i + 1]["s"]), 2)

    chapters = [{"s": 0, "n": "00", "t": "Intro"}]
    for sc in scenes:
        if sc["c"] == "Recap":
            chapters.append({"s": sc["s"], "n": "07", "t": "Outro"})
        if sc["c"] == "Chapter":
            chapters.append({"s": sc["s"], "n": sc["p"]["n"], "t": re.sub(r"\*", "", sc["p"]["title"]).replace("Step ", "Step ")})

    # SFX cues [time, name, gain dB]
    sfx = []
    for i, sc in enumerate(scenes):
        s, b, c = sc["s"], sc["b"], sc["c"]
        if i > 0:
            name, g = TR_SFX[sc["tr"]]
            sfx.append([s + 0.05, name, g])
        if c == "Chapter":
            sfx.append([s + 0.3, "boom-hit", -8])
        if c == "Title":
            sfx.append([s - 2.4, "riser", -10]); sfx.append([s + 0.35, "boom-hit", -4]); sfx.append([s + 1.0, "sparkle", -12])
        if c == "Myth":
            sfx.append([s + b[0], "boom-hit", -5])
        if c in ("Prompt",):
            t0, t1 = s + b[0], s + b[1]
            k = t0
            while k < t1 - 0.3:
                sfx.append([round(k, 2), "typing", -16]); k += 2.9
            steps = sc["p"].get("steps", [])
            st = b[2]; d = sc["e"] - s
            for j in range(len(steps)):
                at = st + j * max(0.6, (d - st - 1) / len(steps))
                sfx.append([s + at, "pop", -16]); sfx.append([s + at + 0.6, "ding", -18])
            continue
        if c == "Commands":
            for j, cmd in enumerate(sc["p"]["cmds"]):
                at = s + b[j]; dur = len(cmd[0]) / 28
                k = at
                while k < at + dur - 0.2:
                    sfx.append([round(k, 2), "typing", -16]); k += 2.9
                sfx.append([at + min(1.8, len(cmd[0]) / 28 + 0.4), "ding", -18])
            continue
        if c == "Checklist":
            for x in b:
                if 0 < x < sc["e"] - s:
                    sfx.append([s + x, "pop", -14]); sfx.append([s + x + 0.5, "ding", -16])
            continue
        if c == "HookSplit":
            sfx.append([0.8, "typing", -16]); sfx.append([s + b[0], "ding", -12]); sfx.append([s + b[0] + 0.3, "whoosh-soft", -10])
            continue
        if c == "LiveTweak":
            sfx.append([s + b[0] + 0.2, "typing", -16]); sfx.append([s + b[0] + 2.2, "whoosh-soft", -12]); sfx.append([s + b[0] + 2.6, "ding", -16])
            continue
        if c == "Skill":
            for k in (0.6, 3.5):
                sfx.append([s + k, "typing", -18])
            sfx.append([s + b[1], "pop", -12]); sfx.append([s + b[1] + 1.0, "pop", -12]); sfx.append([s + b[1] + 1.2, "boom-hit", -12]); sfx.append([s + b[1] + 1.4, "typing", -18])
            continue
        if c == "Render":
            sfx.append([s + 0.4, "typing", -16]); sfx.append([s + b[0] + 0.1, "ding", -10]); sfx.append([s + b[0] + 0.2, "sparkle", -12])
            continue
        if c == "Outro":
            sfx.append([s + b[0], "typing", -14]); sfx.append([s + b[1] + 0.6, "click", -8]); sfx.append([s + b[1] + 0.6, "pop", -10])
            sfx.append([s + b[2] + 0.6, "click", -8]); sfx.append([s + b[2] + 0.6, "ding", -10]); sfx.append([s + b[3], "whoosh-deep", -8])
            continue
        if c == "Silence":
            sfx.append([s + b[1], "whoosh-fast", -10]); sfx.append([s + b[1] + 0.3, "click", -8])
        for x in b:
            if 0 < x < sc["e"] - s and x < 900:
                sfx.append([s + x, "pop", -15])
    sfx = [[round(t, 2), n, g] for t, n, g in sfx if 0 <= t < total]

    out = {"total": total, "scenes": scenes, "caps": caps, "chapters": chapters, "sfx": sfx}
    json.dump(out, open("src/timeline.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    for sc in scenes:
        print(f"{sc['s']:7.2f} {sc['e'] - sc['s']:6.2f}s {sc['tr']:6s} {sc['c']:12s} b={sc['b']}")
    print("chapters:")
    for c in chapters:
        m, s = divmod(int(c["s"]), 60)
        print(f"  {m}:{s:02d} {c['t']}")
    print(f"{len(caps)} caption lines, {len(sfx)} sfx cues, total {total}s")


if __name__ == "__main__":
    main()
