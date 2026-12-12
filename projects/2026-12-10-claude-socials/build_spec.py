#!/usr/bin/env python3
"""Builds src/spec.json for the Socials video: caption lines and scene list, timed to the Whisper words of input/vo.wav.

Times are absolute seconds in the voice-over. Scene `at` cues are absolute too and are made scene-local here.
*stars* mark key words (yellow marker). Lines are split into caption phrases of at most MAX_WORDS words.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
MAX_WORDS = 5
VO_DUR = 232.49
DURATION = round(VO_DUR + 1.3, 2)

LINES = [
    (0.00, 3.50, "Kya aap aaj bhi ek hi video banakar pehle *YouTube* par upload karte ho,"),
    (3.62, 6.74, "fir *Instagram* kholkar caption aur hashtags paste karte ho,"),
    (6.86, 9.72, "fir *LinkedIn* aur *Twitter* ke liye alag se post likhte ho?"),
    (10.28, 13.10, "Bhai, ye *copy-paste* wala zamana ab *khatam* ho chuka hai."),
    (13.24, 16.84, "Aaj ki is 5 minute ki video mein | main aapko step-by-step dikhaunga"),
    (17.08, 19.86, "ki aap *Claude AI* se apna Instagram, YouTube"),
    (20.20, 23.84, "aur baaki saare social media accounts ko | ek saath *automate* kaise kar sakte ho -"),
    (24.26, 28.16, "idea research se lekar caption likhne, | schedule karne aur analytics padhne tak,"),
    (28.84, 30.78, "sab kuch sirf *ek prompt* se."),
    (31.24, 32.30, "Toh chaliye shuru karte hain."),
    (33.48, 37.94, "Sabse pehle ye samjho ki Claude seedhe | aapke Instagram ya YouTube par *post* kaise kar pata hai."),
    (38.00, 40.52, "Iske peeche jo jaadu kaam karta hai, uska naam hai"),
    (40.60, 42.90, "*MCP* yaani | Model Context Protocol."),
    (43.90, 47.00, "Simple bhasha mein, MCP | ek *plug* ya *connector* hai,"),
    (47.32, 50.06, "jo Claude ko aapke social media apps ke | *haath-pair* de deta hai."),
    (50.12, 54.62, "Pehle aap Claude se sirf caption likhwate the | aur fir khud 5 tabs kholkar post karte the."),
    (54.78, 58.60, "Ab MCP connector jodte hi | Claude khud aapki video *upload* kar sakta hai,"),
    (58.70, 60.56, "sahi time par *schedule* kar sakta hai,"),
    (60.76, 63.26, "aur pichle hafte kaun si Reel | sabse zyada chali,"),
    (63.52, 64.80, "uska *data* bhi padh sakta hai."),
    (64.90, 66.68, "Toh chaliye aate hain *Step 1* par -"),
    (66.92, 71.26, "Claude ko Instagram, YouTube aur baaki saare socials se | *connect* kaise karna hai."),
    (71.34, 73.04, "Iske liye aapke paas *3 best* option hain:"),
    (73.20, 76.48, "Agar aapko bilkul *free* aur | sabse aasaan shuruat karni hai,"),
    (76.68, 78.18, "toh *Buffer* ya *Metricool* use karo."),
    (78.42, 81.52, "Dono ka free plan hai aur | dono ka official Claude connector aata hai."),
    (81.64, 84.16, "Agar aap *solo creator* ho aur ek hi jagah se"),
    (84.58, 87.12, "Instagram, YouTube, | LinkedIn, Threads aur X"),
    (87.92, 92.70, "*12 platforms* par posting, analytics | aur yahan tak ki *comments* aur *DMs* bhi | manage karna chahte ho,"),
    (92.78, 94.76, "toh *Blotato* MCP best hai."),
    (95.32, 96.56, "Aur agar aap *open-source* lover ho"),
    (96.64, 99.18, "ya *30* se zyada platforms automate karna chahte ho,"),
    (99.52, 100.82, "toh *Postiz* MCP use karo,"),
    (101.32, 103.54, "jise aap khud ke server par | *free* mein host bhi kar sakte ho."),
    (104.12, 105.58, "Connect karna *2 minute* ka kaam hai."),
    (105.94, 107.14, "Claude app ya Claude Desktop kholo,"),
    (107.54, 109.80, "*Settings* mein Customize aur fir | *Connectors* par jao,"),
    (110.32, 111.26, "*Add Custom Connector* dabao,"),
    (111.62, 113.56, "apne tool ka *MCP URL* paste karo"),
    (113.76, 117.88, "aur apne Instagram Business ya YouTube account se | *official login* karke permission de do."),
    (118.58, 119.98, "Aur agar aap *Claude Code* user ho,"),
    (120.24, 123.90, "toh terminal mein sirf *claude mcp add* | command chalakar ise jod sakte ho."),
    (124.34, 125.28, "Ab aate hain *Step 2* par -"),
    (125.88, 128.58, "asli *one-prompt* | multi-platform automation workflow."),
    (128.94, 131.50, "Maan lo aapki nayi Reel ya Short video taiyaar hai."),
    (131.94, 133.32, "Ab aapko *5 jagah* dimaag nahi lagana."),
    (134.02, 136.24, "Pehle Claude mein apna ek | *Brand Voice Skill* save rakho"),
    (136.60, 139.18, "jisme aapki tone, *Hinglish* style | aur *CTA* fix ho."),
    (139.58, 141.44, "Fir Claude ko sirf *ek prompt* do:"),
    # 142.0 - 161.3: the prompt itself is typed on screen in sync (no captions there)
    (161.90, 164.20, "Claude kuch hi second mein | teenon platforms ke liye"),
    (164.46, 165.56, "alag-alag *optimized copy* likhega,"),
    (166.00, 166.90, "*video upload* karega"),
    (167.14, 168.42, "aur teenon ko *schedule* kar dega."),
    (169.00, 169.40, "Itna hi nahi,"),
    (169.48, 171.92, "agar aap *vidIQ* ka MCP connector bhi jod dete ho,"),
    (172.28, 174.32, "toh har *Monday* subah | Claude khud aapke niche ke"),
    (174.68, 176.10, "*viral outlier* videos scan karke"),
    (176.54, 178.74, "agle *7 din* ke topics aur hooks bhi bana dega."),
    (179.02, 180.32, "Ab aate hain *Step 3* par -"),
    (180.86, 183.66, "*full autopilot* aur | 2 bahut zaroori *safety rules*."),
    (183.94, 186.28, "Agar aap chahte ho ki ye sab | roz ya har hafte apne aap chale,"),
    (186.52, 190.54, "toh aap *Claude Cowork* ke scheduled tasks | ya *n8n* workflow ke saath ise jod sakte ho."),
    (190.62, 192.54, "Lekin 2 safety rules kabhi mat bhoolna:"),
    (193.14, 194.00, "*Number 1*:"),
    (194.28, 197.88, "Kabhi bhi kisi aise third-party tool ko | apna Instagram username aur *password* mat dena"),
    (198.46, 200.24, "jo bina official login ke *bot* chalata ho -"),
    (200.86, 202.66, "isse aapka account *suspend* ho sakta hai."),
    (203.06, 207.12, "Hamesha Instagram Business ya Creator account ko | *official OAuth* connector ke zariye hi jodo."),
    (207.76, 208.60, "*Number 2*:"),
    (208.80, 210.06, "Seedha auto-publish karne ke bajay"),
    (210.40, 212.12, "shuru mein *Draft Mode* ya | *Approval Gate* rakho"),
    (212.46, 215.40, "taaki post live hone se pehle | aap *30 second* mein khud ek baar check kar lo."),
    (215.50, 217.82, "Toh dosto, bas is *3-step* setup se"),
    (218.06, 220.56, "aap apna hafte ka *10 se 15 ghante* ka | social media kaam"),
    (221.02, 222.44, "sirf *10 minute* mein khatam kar sakte ho."),
    (222.52, 226.50, "Agar aapko in saare MCP connectors ke links | aur mere exact automation prompts chahiye,"),
    (226.94, 228.36, "toh neeche comment mein *AUTOMATE* likh do."),
    (228.82, 230.52, "Video pasand aayi ho toh | *like* aur *subscribe* zaroor karna."),
    (231.10, 232.50, "Main milta hoon aapse agli video mein!"),
]

# (start, kind, transition, absolute cue times, params)
SCENES = [
    (0.00, "tabs", None, [1.0, 4.1, 7.3, 8.0, 9.2], {}),
    (10.10, "glitchout", "glitch", [12.54], {}),
    (13.20, "oneprompt", "zoom", [13.6, 17.4, 21.6], {}),
    (24.10, "pipeline", "push", [24.46, 25.72, 26.72, 27.72, 29.5], {}),
    (30.90, "title", "iris", [31.6], {}),
    (33.40, "question", "whip", [], {}),
    (38.00, "mcp", "zoom", [41.4, 44.6], {}),
    (45.60, "plug", "cube", [46.1, 49.24, 47.4], {}),
    (50.10, "oldnew", "push", [54.78, 58.0, 59.8, 60.3], {}),
    (60.70, "analytics", "whip", [60.9, 62.6, 63.5], {}),
    (64.90, "chapter", "flash", [66.0, 66.92], {"n": "1", "title": "CONNECT KARO", "sub": "Claude ↔ Instagram, YouTube & all socials"}),
    (71.30, "tools3", "zoom", [72.2, 72.5, 72.8, 73.4], {}),
    (76.60, "free", "cube", [76.76, 77.30, 79.16, 80.28], {}),
    (81.60, "blotato", "whip", [82.44, 84.58, 85.28, 85.90, 86.48, 87.12, 87.92, 88.98, 89.60, 90.74, 91.34, 93.22, 94.44], {}),
    (95.20, "postiz", "iris", [96.10, 96.90, 99.66, 102.06, 102.44], {}),
    (104.00, "settings", "push", [104.72, 105.94, 107.54, 108.30, 109.26], {}),
    (110.20, "urlpaste", "whip", [110.3, 112.86, 113.35], {}),
    (113.70, "oauth", "zoom", [114.56, 115.62, 116.44, 117.4, 117.88], {}),
    (118.50, "terminal", "glitch", [120.38, 122.2], {}),
    (124.30, "chapter", "flash", [124.76, 125.88], {"n": "2", "title": "1 PROMPT = SAB PLATFORMS", "sub": "one-prompt multi-platform workflow"}),
    (128.90, "videoready", "cube", [130.26, 132.38, 132.94], {}),
    (133.90, "brandvoice", "push", [134.3, 137.06, 137.72, 138.45, 138.85], {}),
    (139.50, "prompt", "zoom", [140.86, 142.0, 144.76, 149.3, 151.88, 154.68, 158.76, 161.32], {}),
    (161.80, "threecopy", "whip", [161.9, 163.40, 162.4], {}),
    (165.90, "toolcalls", "push", [166.0, 167.2, 167.6, 168.0], {}),
    (169.00, "vidiq", "iris", [170.06, 172.74, 174.68, 175.62, 176.84, 177.56], {}),
    (179.00, "chapter", "flash", [179.92, 180.86], {"n": "3", "title": "FULL AUTOPILOT", "sub": "+ 2 bahut zaroori safety rules"}),
    (183.90, "autopilot", "push", [185.14, 185.56, 187.08, 188.76], {}),
    (190.60, "rules", "zoom", [191.46], {}),
    (193.10, "rule1", "whip", [193.14, 197.32, 199.76, 201.96, 203.06, 205.30], {}),
    (207.60, "rule2", "cube", [207.76, 209.42, 210.68, 211.46, 212.88, 213.62, 214.9], {}),
    (215.50, "timesave", "flash", [217.02, 219.38, 221.36], {}),
    (222.50, "comment", "push", [224.52, 226.18, 227.2, 227.84], {}),
    (228.70, "subscribe", "zoom", [229.68, 229.94, 230.6, 231.82], {}),
]
SECTIONS = [(0, "INTRO"), (33.3, "MCP KYA HAI?"), (64.8, "STEP 1 · CONNECT"), (124.2, "STEP 2 · 1-PROMPT PUBLISH"), (178.9, "STEP 3 · AUTOPILOT + SAFETY"), (215.4, "OUTRO")]


def words_of(line):
    out, key = [], False
    for tok in line.replace("|", " ").split():
        st, en = tok.startswith("*"), tok.rstrip(",.!?:;-").endswith("*")
        if st:
            key = True
        out.append((tok.replace("*", ""), key))
        if en:
            key = False
    return out


def phrases():
    out = []
    for s, e, text in LINES:
        ws = words_of(text)
        wts = [max(2, len(re.sub(r"[^A-Za-z0-9]", "", w))) + 1.5 for w, _ in ws]
        tot, t, timed = sum(wts), s, []
        for (w, k), wt in zip(ws, wts):
            d = (e - s) * wt / tot
            timed.append({"t": w, "s": round(t, 3), "e": round(t + d, 3), **({"k": True} if k else {})})
            t += d
        parts = [len(words_of(p)) for p in text.split("|")]
        i0 = 0
        for n in parts:
            chunk = timed[i0:i0 + n]; i0 += n
            while chunk:  # long parts still split at MAX_WORDS, never leaving one word alone
                if len(chunk) <= MAX_WORDS:
                    out.append({"words": chunk}); break
                cut = MAX_WORDS if len(chunk) - MAX_WORDS != 1 else MAX_WORDS - 1
                out.append({"words": chunk[:cut]}); chunk = chunk[cut:]
    return out


def main():
    sc = []
    for i, (st, kind, tr, at, p) in enumerate(SCENES):
        end = SCENES[i + 1][0] if i + 1 < len(SCENES) else DURATION
        for a in at:
            assert st - 0.5 <= a <= end + 0.5, (kind, st, a)
        sc.append({"start": st, "kind": kind, **({"tr": tr} if tr else {}), "at": [round(a - st, 3) for a in at], "p": p})
    spec = {"handle": "@anshul_rathaur47", "duration": DURATION, "phrases": phrases(), "scenes": sc,
            "sections": [{"start": s, "label": l} for s, l in SECTIONS], "vo": "vo.wav", "music": "music/bed.mp3", "musicVol": 0.05}
    json.dump(spec, open(os.path.join(HERE, "src", "spec.json"), "w"), ensure_ascii=False, indent=1)
    print(f"{len(sc)} scenes, {len(spec['phrases'])} phrases, {DURATION} s = {round(DURATION * 30)} frames")


if __name__ == "__main__":
    main()
