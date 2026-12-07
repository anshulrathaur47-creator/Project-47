"""v3 (interview cut): the voice-over intro, then the Media Times interview (0057) runs almost uncut.
Very little text (logo bug, place/date, two lower thirds), no ticker or cards, a sad piano bed under everything.

Jamshedpur: six trucks burn at a transport yard in Mango, one dead, four injured. Were the trucks really abandoned?
News short for The Media Times .live, built from the reporter's WhatsApp clips and a voice-over note.

Video: landscape clips sit in a 1080x900 panel over a blurred copy of themselves; vertical clips fill the frame.
Fast news cuts (hard cuts, white flashes, whip-pans with motion blur, a dip to the end card), slow push-ins.
Graphics: logo sting, logo bug, place/date tag, BREAKING label, red/white lower thirds, voice-over captions with gold
key words, byte subtitles, two question cards, a researched facts card, a summary card, a ticker and a logo end card.
Audio: the voice note (cleaned), natural sound under the pictures, the byte, a low tension bed made in code, SFX.

Usage: python3 make_news.py [--frames 30,300,...] [--audio-only]
"""
import argparse
import os
import subprocess
import wave

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
RAW = os.path.join(ROOT, "raw-videos", "2026-12-07-jamshedpur-truck-fire")
LOGO = os.path.join(ROOT, "brand-kit", "logo-the-media-times-live.jpg")
VO = os.path.join(ROOT, "assets", "music", "jamshedpur-truck-fire-voice-note.mp3")
SFX = os.path.join(ROOT, "assets", "sfx", "generated")
OUT = os.path.join(HERE, "jamshedpur_truck_fire_interview.mp4")
PIANO = os.path.join(ROOT, "assets", "music", "generated", "sad-piano-70bpm.mp3")
W, H, FPS, SR = 1080, 1920, 30, 48000
RED = (200, 16, 30)
DEEP = (140, 10, 14)
DARK = (22, 10, 12)
GOLD = (255, 214, 110)
WHITE = (255, 255, 255)
FONT_B = "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf"
LAT_B = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
LAT_R = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
PANEL_CY = 760          # vertical centre of the landscape panel (310..1210)
DISSOLVE = 9
DIP = 7
WHIP = 5                # frames each side
FLASH = 5
VO_AT = 1.0             # voice note starts here (its first word is at 0.86 s inside the file)


def src(n):
    return os.path.join(RAW, f"VID-20261207-WA{n}.mp4")


# source sizes (after rotation): landscape clips are cropped to a 1080x900 panel, vertical ones fill the frame
SIZE = {"0038": (832, 464), "0051": (848, 480), "0057": (832, 464)}
VERTICAL = {"0037", "0053", "0054", "0055"}


def V(clip, t_in, dur, trans="cut", zoom=1.06, cx=None, audio=("nat", 0.15), sup=None, card=None, note="", blur=False, full=False, adur=None):
    return dict(full=full, adur=adur, kind="video", clip=clip, t_in=t_in, dur=dur, trans=trans, zoom=zoom, cx=cx, audio=audio, sup=sup, card=card, note=note, blur=blur)


SHOTS = [
    dict(kind="logo", dur=1.2, trans="cut", audio=None, sup=None, card=None, note="logo sting"),
    V("0042", 0.5, 2.2, trans="flash", zoom=1.10, cx=470, note="truck cabin in flames"),
    V("0048", 0.5, 1.9, trans="whip", cx=424, note="row of burning trucks"),
    V("0049", 5.5, 2.3, trans="cut", zoom=1.08, cx=470, note="cabin burning"),
    V("0043", 2.0, 2.0, trans="flash", cx=520, note="fire tender, crowd"),
    V("0051", 6.5, 1.9, trans="cut", cx=520, note="wide: flames over the yard"),
    V("0055", 3.0, 2.3, trans="whip", zoom=1.05, note="burnt-out trucks (vertical)"),
    V("0054", 0.2, 1.5, trans="cut", zoom=1.05, note="parked trucks at night (vertical)"),
    V("0042", 6.0, 2.1, trans="flash", zoom=1.08, cx=430, note="cabin burning"),
    V("0049", 9.0, 2.4, trans="cut", zoom=1.12, cx=430, note="flames in the cabin"),
    V("0037", 0.3, 3.0, trans="whip", zoom=1.04, audio=("nat", 0.25), sup="C", note="walking into the yard (vertical)"),
    V("0057", 1.3, 16.2, trans="dip", zoom=1.02, full=True, audio=("byte", 1.0), adur=128.7, sup="G", note="INTERVIEW wide"),
    V("0057", 17.5, 17.0, trans="cut", zoom=1.06, cx=300, audio=None, note="INTERVIEW tight"),
    V("0057", 34.5, 11.5, trans="cut", zoom=1.02, full=True, audio=None, note="INTERVIEW wide"),
    V("0057", 46.0, 18.0, trans="cut", zoom=1.06, cx=300, audio=None, note="INTERVIEW tight"),
    V("0057", 64.0, 14.0, trans="cut", zoom=1.02, full=True, audio=None, note="INTERVIEW wide"),
    V("0057", 78.0, 16.0, trans="cut", zoom=1.06, cx=300, audio=None, note="INTERVIEW tight"),
    V("0057", 94.0, 12.0, trans="cut", zoom=1.02, full=True, audio=None, note="INTERVIEW wide"),
    V("0057", 106.0, 10.0, trans="cut", zoom=1.06, cx=300, audio=None, note="INTERVIEW tight"),
    V("0057", 116.0, 14.0, trans="cut", zoom=1.02, full=True, audio=None, note="INTERVIEW wide"),
    dict(kind="endlogo", dur=3.2, trans="dip", audio=None, sup=None, card=None, note="logo end card"),
]

starts = []
_t = 0.0
for s in SHOTS:
    starts.append(_t)
    _t += s["dur"]
TOTAL = _t
NFRAMES = int(round(TOTAL * FPS))

# lower thirds keyed by shot "sup": (line1 on red, line2 on white)
SUP_TEXT = {
    "A": ("जमशेदपुर में भीषण अग्निकांड", "छह ट्रक जलकर खाक, एक की मौत, चार घायल"),
    "B": ("लावारिस खड़ी थीं गाड़ियां?", "तो फिर उनके अंदर लोग कैसे सो रहे थे"),
    "C": ("The Media Times ग्राउंड रिपोर्ट", "मानगो ट्रांसपोर्ट नगर, जमशेदपुर"),
    "D": ("मौके पर मौजूद व्यक्ति", "आग लगने की वजह पर"),
    "E": ("प्रत्यक्षदर्शी", "मौके पर मौजूद युवक"),
    "F": ("पुलिस मौके पर पहुंची", "मामले की जांच शुरू"),
    "G": ("मौके पर मौजूद व्यक्ति", "The Media Times से बातचीत"),
}

# voice-over captions, in voice-note seconds; *word* is drawn in gold
VO_LINES = [
    (0.86, 3.75, "*छह ट्रक* आग की भीषण चपेट में"),
    (4.10, 6.65, "*एक ज़िंदगी* ख़त्म… *चार लोग* घायल"),
    (7.20, 10.40, "जमशेदपुर में इस हादसे ने *कई सवाल* खड़े कर दिए"),
    (10.60, 14.25, "बताया जा रहा है कि ये वाहन *लावारिस* हालत में खड़े थे"),
    (14.30, 16.70, "लेकिन अगर गाड़ियां *लावारिस* थीं,"),
    (16.75, 18.75, "तो इनके भीतर *कौन सो रहा था?*"),
    (19.00, 21.70, "हादसे की तस्वीरें और हमारी *ग्राउंड रिपोर्ट* देखिए"),
]

# byte subtitles, in clip-0038 seconds (Whisper on a noisy street recording, read by hand)
BYTE_LINES = {
    "0038": [
        (12.80, 16.95, "हो सकता है किसी ने बीड़ी-सिगरेट पीकर फेंक दी हो"),
        (18.70, 20.85, "या फिर शॉर्ट सर्किट भी हो सकता है"),
    ],
    "0050": [
        (0.50, 2.50, "एक गाड़ी में पहले आग लगी थी"),
        (59.50, 65.65, "जैसे ही ख़बर मिली, सबने अपनी-अपनी गाड़ी निकाली"),
    ],
}

Q1 = ["क्या इन वाहनों की", "निगरानी होती थी?"]
Q2 = ["क्या किसी को पता था कि", "इन गाड़ियों में लोग रह रहे थे?"]
FACTS = [
    ("जगह", "मानगो ट्रांसपोर्ट नगर, उलीडीह थाना क्षेत्र"),
    ("समय", "सोमवार शाम करीब 7 बजे"),
    ("दमकल", "करीब एक घंटे में आग पर काबू"),
    ("मृतक", "गाड़ी में सो रहा था, पहचान अभी नहीं"),
    ("पुलिस", "शॉर्ट सर्किट की आशंका, जांच जारी"),
]

TICKER = ("जमशेदपुर: मानगो ट्रांसपोर्ट नगर के ट्रांसपोर्ट यार्ड में भीषण आग   |   छह ट्रक जलकर खाक, एक की मौत, चार घायल   |   "
          "मृतक गाड़ी के अंदर सो रहा था, पहचान अब तक नहीं   |   दमकल ने करीब एक घंटे में आग पर काबू पाया   |   "
          "उलीडीह पुलिस जांच में जुटी   |   सवाल: लावारिस गाड़ियों में लोग कैसे रह रहे थे?   |   ")


# ------------------------------------------------------------------ graphics helpers
def font(size, bold=True):
    return ImageFont.truetype(FONT_B if bold else FONT_R, size, layout_engine=ImageFont.Layout.RAQM)


def lat_font(size, bold=True):
    return ImageFont.truetype(LAT_B if bold else LAT_R, size, layout_engine=ImageFont.Layout.RAQM)


def runs(text):
    """Split into (chunk, is_latin) so English letters use a Latin font (the Devanagari font has none)."""
    out = []
    for ch in text:
        lat = ch.isascii() and ch.isalpha()
        if out and (out[-1][1] == lat or ch in " .,-'"):
            out[-1][0] += ch
        else:
            out.append([ch, lat])
    return out


def mlen(text, size, bold=True):
    return sum((lat_font(size, bold) if lat else font(size, bold)).getlength(c) for c, lat in runs(text))


def mdraw(d, xy, text, size, fill, bold=True, sw=0, stroke=(0, 0, 0)):
    x, y = xy
    for c, lat in runs(text):
        f = lat_font(size, bold) if lat else font(size, bold)
        d.text((x, y + (int(size * 0.05) if lat else 0)), c, font=f, fill=fill, stroke_width=sw, stroke_fill=stroke)
        x += f.getlength(c)


def text_box(text, size, fg, bg, pad=(26, 10), bold=True, radius=8, minw=0):
    f = font(size, bold)
    l, t, r, b = f.getbbox(text)
    r = l + mlen(text, size, bold)
    w, h = max(minw, int(r - l + pad[0] * 2)), int(size * 1.45) + pad[1] * 2
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius, fill=bg)
    mdraw(d, (pad[0] - l, pad[1] + (int(size * 1.45) - size) // 2 - int(size * 0.18)), text, size, fg, bold)
    return im


def rich_text(text, size, maxw=1000, sw=6):
    """One line with *gold* words, white elsewhere, black stroke. Shrinks to fit maxw."""
    parts = [(p, i % 2 == 1) for i, p in enumerate(text.split("*")) if p]
    while True:
        f = font(size)
        tw = sum(mlen(p, size) for p, _ in parts)
        if tw <= maxw or size <= 34:
            break
        size -= 2
    im = Image.new("RGBA", (int(tw) + 4 * sw + 8, int(size * 1.75)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    x = 2 * sw
    for p, gold in parts:
        mdraw(d, (x, int(size * 0.12)), p, size, GOLD if gold else WHITE, sw=sw)
        x += mlen(p, size)
    return im


def to_np(im):
    return np.asarray(im, dtype=np.float32)


def paste(frame, layer, x, y, alpha=1.0):
    h, w = layer.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0 or alpha <= 0:
        return
    L = layer[y0 - y:y1 - y, x0 - x:x1 - x]
    a = L[..., 3:4] / 255.0 * alpha
    frame[y0:y1, x0:x1] = frame[y0:y1, x0:x1] * (1 - a) + L[..., :3] * a


def ease_out(x):
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


def back_out(x):
    x = min(1.0, max(0.0, x))
    c = 1.9
    return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2


def logo_rgba(size, radius):
    im = Image.open(LOGO).convert("RGB").resize((size, size), Image.LANCZOS)
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius, fill=255)
    out = im.convert("RGBA")
    out.putalpha(m)
    pad = 18
    canvas = Image.new("RGBA", (size + pad * 2, size + pad * 2), (0, 0, 0, 0))
    sh = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(sh).rounded_rectangle((pad, pad + 6, pad + size, pad + size + 6), radius, fill=150)
    sh = sh.filter(ImageFilter.GaussianBlur(9))
    canvas.paste((0, 0, 0, 255), (0, 0), sh)
    canvas.alpha_composite(out, (pad, pad))
    ImageDraw.Draw(canvas).rounded_rectangle((pad, pad, pad + size - 1, pad + size - 1), radius, outline=(255, 255, 255, 230), width=3)
    return canvas


def card_bg(w, h, alpha=225, border=RED):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), 22, fill=DARK + (alpha,), outline=border + (255,), width=4)
    return im


def question_card(lines):
    """Dark card with a big red '?' badge and two lines of question text."""
    w, h = 980, 400
    im = card_bg(w, h)
    d = ImageDraw.Draw(im)
    d.ellipse((40, 40, 180, 180), fill=RED + (255,))
    fq = font(110)
    l, t, r, b = fq.getbbox("?")
    d.text((110 - (r + l) / 2, 104 - (b + t) / 2), "?", font=fq, fill=WHITE)
    d.text((210, 62), "सवाल", font=font(44), fill=GOLD)
    d.text((210, 122), "जिसका जवाब ज़रूरी है", font=font(32, False), fill=(235, 220, 220))
    y = 220
    for ln in lines:
        f = font(58)
        sz = 58
        while f.getlength(ln) > w - 80:
            sz -= 2
            f = font(sz)
        d.text((40, y), ln, font=f, fill=WHITE)
        y += int(sz * 1.35)
    return im


def facts_card():
    w = 1000
    rows = len(FACTS)
    h = 130 + rows * 104
    im = card_bg(w, h, alpha=232)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, 96), 22, fill=RED + (255,))
    d.rectangle((0, 60, w - 1, 96), fill=RED + (255,))
    d.text((34, 12), "अब तक क्या पता है", font=font(50), fill=WHITE)
    for i, (k, v) in enumerate(FACTS):
        y = 124 + i * 104
        kb = text_box(k, 34, DARK, GOLD + (255,), pad=(18, 4), radius=8, minw=150)
        im.alpha_composite(kb, (30, y + 6))
        f = font(38)
        sz = 38
        while f.getlength(v) > w - 230:
            sz -= 2
            f = font(sz)
        d.text((200, y + 8), v, font=f, fill=WHITE)
    return im


def summary_rows():
    items = [("1", "मौत"), ("4", "घायल"), ("6", "ट्रक खाक")]
    out = []
    for n, lab in items:
        im = Image.new("RGBA", (300, 250), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, 299, 249), 24, fill=DARK + (230,), outline=RED + (255,), width=4)
        fn = font(130)
        l, t, r, b = fn.getbbox(n)
        d.text((150 - (r + l) / 2, 20 - t + 6), n, font=fn, fill=GOLD)
        fl = font(44)
        l, t, r, b = fl.getbbox(lab)
        d.text((150 - (r + l) / 2, 182 - t), lab, font=fl, fill=WHITE)
        out.append(to_np(im))
    return out


class Graphics:
    def __init__(self):
        self.bug = to_np(logo_rgba(150, 18))
        self.tag = to_np(text_box("जमशेदपुर", 40, WHITE, RED + (255,)))
        self.date = to_np(text_box("7 दिसंबर 2026", 34, WHITE, DARK + (225,)))
        f = font(36)
        unit = int(f.getlength(TICKER))
        strip = Image.new("RGBA", (unit * 2, 70), DARK + (238,))
        d = ImageDraw.Draw(strip)
        for k in range(2):
            d.text((k * unit, 4), TICKER, font=f, fill=WHITE)
        self.ticker, self.ticker_unit = to_np(strip), unit
        self.ticker_label = to_np(text_box("ताज़ा ख़बर", 36, WHITE, RED + (255,), pad=(22, 4), radius=0))
        self.breaking = to_np(text_box("LIVE  ब्रेकिंग न्यूज़", 40, WHITE, RED + (255,), pad=(24, 6)))
        self.supers = {k: (to_np(text_box(a, 48, WHITE, RED + (255,))), to_np(text_box(b, 38, DARK, WHITE + (245,)))) for k, (a, b) in SUP_TEXT.items()}
        self.vo = []
        self.subs = []
        for i, s in enumerate(SHOTS):
            au = s.get("audio")
            if au and au[0] == "byte":
                for a, b, t in BYTE_LINES.get(s["clip"], []):
                    lo, hi = max(a, s["t_in"]), min(b, s["t_in"] + s["dur"])
                    if hi - lo > 0.3:
                        self.subs.append((starts[i] + lo - s["t_in"], starts[i] + hi - s["t_in"], to_np(rich_text(t, 52))))
        self.who = to_np(rich_text("*अंदर कौन सो रहा था?*", 84, sw=8))
        self.q1, self.q2 = to_np(question_card(Q1)), to_np(question_card(Q2))
        self.facts = to_np(facts_card())
        self.sum_rows = summary_rows()
        self.sum_t1 = to_np(rich_text("और *कई सवाल…*", 76, sw=7))
        self.sum_t2 = to_np(text_box("जवाब अब जांच से सामने आना चाहिए", 42, DARK, WHITE + (245,)))
        self.sum_t3 = to_np(text_box("The Media Times की ग्राउंड रिपोर्ट", 44, WHITE, RED + (255,)))
        self.logo_big = logo_rgba(560, 46)
        self.e_1 = to_np(rich_text("ऐसी ही ख़बरों के लिए", 56, sw=5))
        self.e_2 = to_np(text_box("फॉलो करें", 54, WHITE, RED + (255,)))
        g = np.zeros((300, W, 4), np.float32)
        g[..., 3] = np.linspace(0, 190, 300)[:, None]
        self.grad = g
        # lower-third spans: merge consecutive shots with the same sup
        self.spans = []
        for i, s in enumerate(SHOTS):
            k = s.get("sup")
            if k is None:
                continue
            a, b = starts[i], starts[i] + s["dur"]
            if self.spans and self.spans[-1][2] == k and abs(self.spans[-1][1] - a) < 1e-6:
                self.spans[-1][1] = b
            else:
                self.spans.append([a, b, k])
        for sp in self.spans:
            if sp[2] in ("D", "G"):
                sp[1] = min(sp[1], sp[0] + 4.5)

    def chrome(self, fr, t):
        paste(fr, self.bug, W - self.bug.shape[1] - 30, 112)
        paste(fr, self.tag, 44, 150)
        paste(fr, self.date, 44 + self.tag.shape[1] + 10, 154)

    def draw(self, fr, t, i):
        s = SHOTS[i]
        if s["kind"] in ("logo", "endlogo"):
            return
        self.chrome(fr, t)
        u = t - starts[i]
        card = s.get("card")
        if card == "breaking" or (card == "who"):
            pulse = 0.75 + 0.25 * abs(np.sin(t * 5))
            if card == "breaking":
                paste(fr, self.breaking, 44, 340, pulse)
        if card == "who":
            k = back_out((u - 1.0) / 0.35)
            if k > 0:
                im = self.who
                sc = max(0.05, k)
                L = cv2.resize(im, (int(im.shape[1] * sc), int(im.shape[0] * sc)))
                paste(fr, L, (W - L.shape[1]) // 2, 560 - L.shape[0] // 2, min(1.0, k))
        if card in ("q1", "q2"):
            L = self.q1 if card == "q1" else self.q2
            k = ease_out((u - 0.2) / 0.4)
            paste(fr, L, (W - L.shape[1]) // 2, int(560 + 60 * (1 - k)), k)
        if card == "facts":
            L = self.facts
            k = ease_out((u - 0.15) / 0.4)
            y0 = 760 - L.shape[0] // 2
            # reveal row by row
            head = 110
            paste(fr, L[:head], (W - L.shape[1]) // 2, int(y0 + 40 * (1 - k)), k)
            for r in range(len(FACTS)):
                kr = ease_out((u - 0.5 - r * 0.55) / 0.35)
                a, b = 116 + r * 104, 116 + (r + 1) * 104
                paste(fr, L[a:b], (W - L.shape[1]) // 2 + int(-60 * (1 - kr)), y0 + a, kr)
            if L.shape[0] > 116 + len(FACTS) * 104:
                paste(fr, L[116 + len(FACTS) * 104:], (W - L.shape[1]) // 2, y0 + 116 + len(FACTS) * 104, k)
        if card == "summary":
            for r, L in enumerate(self.sum_rows):
                kr = back_out((u - 0.2 - r * 0.25) / 0.35)
                if kr <= 0:
                    continue
                sc = max(0.05, kr)
                M = cv2.resize(L, (int(L.shape[1] * sc), int(L.shape[0] * sc)))
                cx = 200 + r * 340
                paste(fr, M, cx - M.shape[1] // 2, 520 - M.shape[0] // 2, min(1.0, kr))
            k1, k2, k3 = (ease_out((u - d) / 0.4) for d in (1.1, 1.6, 2.2))
            paste(fr, self.sum_t1, (W - self.sum_t1.shape[1]) // 2, int(720 + 30 * (1 - k1)), k1)
            paste(fr, self.sum_t2, (W - self.sum_t2.shape[1]) // 2, int(860 + 30 * (1 - k2)), k2)
            paste(fr, self.sum_t3, (W - self.sum_t3.shape[1]) // 2, int(1240 + 30 * (1 - k3)), k3)
        for a, b, k_ in self.spans:
            if a + 0.2 <= t < b - 0.05:
                l1, l2 = self.supers[k_]
                k = ease_out((t - a - 0.2) / 0.35) * (1 - ease_out((t - (b - 0.35)) / 0.3))
                x = int(-800 * (1 - k)) + 44
                paste(fr, l1, x, 1240, k)
                paste(fr, l2, x, 1240 + l1.shape[0] + 6, k)
        caps = [(a, b, im) for a, b, im in self.vo + self.subs if a <= t < b]
        if caps:
            paste(fr, self.grad, 0, 1210 - 300, 0.85)
        for a, b, im in caps:
            k = min(1.0, (t - a) / 0.12, (b - t) / 0.12)
            sc = 0.92 + 0.08 * ease_out((t - a) / 0.18)
            L = cv2.resize(im, (int(im.shape[1] * sc), int(im.shape[0] * sc))) if sc < 0.999 else im
            paste(fr, L, (W - L.shape[1]) // 2, 1105 - L.shape[0] // 2 + 20, k)


# ------------------------------------------------------------------ picture
def push_in(img, z):
    if z <= 1.001:
        return img
    h, w = img.shape[:2]
    cw, ch = int(w / z), int(h / z)
    x0, y0 = (w - cw) // 2, (h - ch) // 2
    return cv2.resize(img[y0:y0 + ch, x0:x0 + cw], (w, h), interpolation=cv2.INTER_LINEAR)


def soft_bg(panel):
    ph, pw = panel.shape[:2]
    s = H / ph
    fill = cv2.resize(panel, (int(pw * s), H), interpolation=cv2.INTER_AREA)
    x0 = (fill.shape[1] - W) // 2
    fill = fill[:, x0:x0 + W]
    tiny = cv2.resize(fill, (27, 48), interpolation=cv2.INTER_AREA)
    bg = cv2.resize(tiny, (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    return bg * 0.42


def compose_panel(panel, z):
    ph = panel.shape[0]
    fr = soft_bg(panel)
    p = push_in(panel, z).astype(np.float32)
    y0 = PANEL_CY - ph // 2
    fr[y0:y0 + ph] = p
    fr[y0 - 6:y0, :] = RED
    fr[y0 + ph:y0 + ph + 6, :] = RED
    return fr


def video_reader(shot, n):
    clip, t_in = shot["clip"], shot["t_in"]
    if clip in VERTICAL:
        vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},unsharp=5:5:0.6"
        oh = H
    elif shot.get("full"):
        sw, sh = SIZE.get(clip, (848, 478))
        oh = int(round(W * sh / sw / 2) * 2)
        vf = f"scale={W}:{oh}:flags=lanczos,unsharp=5:5:0.8"
    else:
        sw, sh = SIZE.get(clip, (848, 478))
        ch = sh
        cw = int(round(ch * W / 900 / 2) * 2)
        cx = shot["cx"] or sw / 2
        x0 = int(min(max(0, cx - cw / 2), sw - cw))
        oh = 900
        vf = f"crop={cw}:{ch}:{x0}:0,scale={W}:{oh}:flags=lanczos,unsharp=5:5:0.8"
    vf += ",eq=contrast=1.06:saturation=1.12:brightness=0.02,fps=30"
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{t_in}", "-i", src(clip), "-t", f"{n / FPS + 0.3}", "-vf", vf, "-an",
                         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    last = None
    for _ in range(n):
        buf = p.stdout.read(W * oh * 3)
        if len(buf) == W * oh * 3:
            last = np.frombuffer(buf, np.uint8).reshape(oh, W, 3)
        yield last if last is not None else np.zeros((oh, W, 3), np.uint8)
    p.stdout.close()
    p.kill()


def logo_frame():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.sqrt(((xx - W / 2) / W) ** 2 + ((yy - H * 0.42) / H) ** 2)
    base = np.clip(1.0 - r * 1.25, 0, 1)[..., None]
    return np.array([18, 2, 4], np.float32) + (np.array([150, 8, 14], np.float32) - [18, 2, 4]) * base


_BG = None


def red_bg():
    global _BG
    if _BG is None:
        _BG = logo_frame()
    return _BG.copy()


class MicBlur:
    """Hides another channel's mic (red foam ball + white 'Daily News' flag) in a 1080x900 panel.
    Finds the red ball per frame (strict red hue, lower half), smooths the box, pixelates ball-top..bottom."""
    def __init__(self):
        self.box = None

    def find(self, img):
        h, w = img.shape[:2]
        y0 = int(h * 0.50)
        hsv = cv2.cvtColor(img[y0:], cv2.COLOR_RGB2HSV)
        hh, ss, vv = hsv[..., 0], hsv[..., 1], hsv[..., 2]
        m = (((hh < 7) | (hh > 172)) & (ss > 110) & (vv > 110)).astype(np.uint8)
        m[:, : int(w * 0.2)] = 0
        m[:, int(w * 0.85):] = 0
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        n, lab, st, cen = cv2.connectedComponentsWithStats(m)
        best = None
        for k in range(1, n):
            x, y, bw, bh, area = st[k]
            if area < 900:
                continue
            if best is None or area > best[4]:
                best = (x, y + y0, bw, bh, area)
        return best

    def __call__(self, img):
        h, w = img.shape[:2]
        f = self.find(img)
        if f is not None:
            x, y, bw, bh, _ = f
            cx = x + bw / 2
            bw = max(bw, 90)
            # the flag below the ball is wider than the ball
            tgt = np.array([cx - bw * 1.05, y - 20, cx + bw * 1.05, h], np.float32)
            self.box = tgt if self.box is None else self.box * 0.6 + tgt * 0.4
        if self.box is None:
            return img
        x0, y0, x1, y1 = [int(v) for v in self.box]
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
        if x1 - x0 < 10 or y1 - y0 < 10:
            return img
        out = img.copy()
        reg = out[y0:y1, x0:x1]
        small = cv2.resize(reg, (max(1, (x1 - x0) // 22), max(1, (y1 - y0) // 22)), interpolation=cv2.INTER_AREA)
        pix = cv2.resize(small, (x1 - x0, y1 - y0), interpolation=cv2.INTER_NEAREST)
        pix = cv2.GaussianBlur(pix, (0, 0), 6)
        # soft edges
        mk = np.zeros((y1 - y0, x1 - x0), np.float32)
        cv2.rectangle(mk, (14, 14), (x1 - x0 - 15, y1 - y0 + 40), 1.0, -1)
        mk = cv2.GaussianBlur(mk, (0, 0), 7)[..., None]
        out[y0:y1, x0:x1] = (pix * mk + reg * (1 - mk)).astype(np.uint8)
        return out


def shot_frames(i, n):
    s = SHOTS[i]
    N = int(round(s["dur"] * FPS))
    if s["kind"] in ("logo", "endlogo"):
        for _ in range(n):
            yield red_bg()
        return
    mic = MicBlur() if s.get("blur") else None
    for j, img in enumerate(video_reader(s, n)):
        if mic is not None:
            img = mic(img)
        z = 1 + (s["zoom"] - 1) * min(1.0, j / max(1, N - 1))
        if s["clip"] in VERTICAL:
            yield push_in(img, z).astype(np.float32)
        else:
            yield compose_panel(img, z)


def whip(fr, k, direction):
    """k 0..1 strength; shifts the frame sideways with horizontal motion blur."""
    if k <= 0:
        return fr
    sh = int(direction * k * W * 0.45)
    out = np.roll(fr, sh, axis=1)
    ks = int(9 + 120 * k) | 1
    return cv2.blur(out, (ks, 1))


def draw_logo_layer(fr, i, j, g):
    s = SHOTS[i]
    u = j / FPS
    if s["kind"] == "logo":
        k = ease_out(u / 0.45)
        sc = 0.8 + 0.2 * back_out(u / 0.5)
        im = g.logo_big.resize((max(1, int(g.logo_big.width * sc)), max(1, int(g.logo_big.height * sc))), Image.LANCZOS)
        L = to_np(im)
        xs = np.arange(L.shape[1])[None, :] + np.arange(L.shape[0])[:, None] * 0.35
        cx = (u - 0.3) / 0.7 * (L.shape[1] * 1.6) - L.shape[1] * 0.3
        sweep = np.clip(1 - np.abs(xs - cx) / 60, 0, 1) * 0.45 * (L[..., 3] / 255)
        L[..., :3] = L[..., :3] + (255 - L[..., :3]) * sweep[..., None]
        paste(fr, L, (W - L.shape[1]) // 2, int(H * 0.42 - L.shape[0] / 2), k)
    elif s["kind"] == "endlogo":
        k = ease_out(u / 0.5)
        sc = 0.9 + 0.1 * k
        im = g.logo_big.resize((int(g.logo_big.width * sc), int(g.logo_big.height * sc)), Image.LANCZOS)
        L = to_np(im)
        paste(fr, L, (W - L.shape[1]) // 2, int(H * 0.38 - L.shape[0] / 2), k)
        k1, k2 = ease_out((u - 0.5) / 0.4), ease_out((u - 0.8) / 0.4)
        paste(fr, g.e_1, (W - g.e_1.shape[1]) // 2, int(1150 + 30 * (1 - k1)), k1)
        paste(fr, g.e_2, (W - g.e_2.shape[1]) // 2, int(1255 + 30 * (1 - k2)), k2)


def render_frames(only=None):
    g = Graphics()
    tail = None
    for i, s in enumerate(SHOTS):
        f0 = int(round(starts[i] * FPS))
        n = int(round(s["dur"] * FPS))
        nxt = SHOTS[i + 1]["trans"] if i + 1 < len(SHOTS) else "cut"
        extra = DISSOLVE if nxt == "dissolve" else 0
        need = only is None or any(f0 - DISSOLVE <= f < f0 + n + DISSOLVE for f in only)
        if not need:
            tail = None
            continue
        new_tail = []
        for j, base in enumerate(shot_frames(i, n + extra)):
            f = f0 + j
            in_dissolve = s["trans"] == "dissolve" and tail and j < len(tail)
            if only is not None and j < n and f not in only and not in_dissolve:
                continue
            fr = base.copy()
            if s["trans"] == "whip" and j < WHIP:
                fr = whip(fr, 1 - j / WHIP, 1)
            if nxt == "whip" and j >= n - WHIP:
                fr = whip(fr, (j - (n - WHIP) + 1) / WHIP, -1)
            if s["kind"] in ("logo", "endlogo"):
                draw_logo_layer(fr, i, j, g)
            g.draw(fr, f / FPS, i)
            if j >= n:
                new_tail.append(fr)
                continue
            if in_dissolve:
                a = (j + 1) / (len(tail) + 1)
                fr = tail[j] * (1 - a) + fr * a
            if only is not None and f not in only:
                continue
            if s["trans"] == "flash" and j < FLASH:
                a = (1 - j / FLASH) ** 1.5
                fr = fr * (1 - a) + 255 * a
            if s["trans"] == "dip" and j < DIP:
                fr *= j / DIP
            if nxt == "dip" and j >= n - DIP:
                fr *= (n - 1 - j) / DIP
            if i == 0 and j < 5:
                fr *= j / 5
            if f >= NFRAMES - 15:
                fr *= max(0.0, (NFRAMES - 1 - f) / 15)
            yield f, np.clip(fr, 0, 255).astype(np.uint8)
        tail = new_tail


# ------------------------------------------------------------------ audio
def load_audio(path, t_in=0.0, dur=None, af=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", f"{t_in}", "-i", path]
    if dur:
        cmd += ["-t", f"{dur}"]
    if af:
        cmd += ["-af", af]
    cmd += ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.float32).reshape(-1, 2).copy()


def place(mix, x, t0, fade=0.08):
    if len(x) == 0:
        return
    fl = min(int(fade * SR), len(x) // 2)
    if fl > 0:
        x[:fl] *= np.linspace(0, 1, fl)[:, None]
        x[-fl:] *= np.linspace(1, 0, fl)[:, None]
    s = int(t0 * SR)
    e = min(len(mix), s + len(x))
    mix[s:e] += x[: e - s]


def tension_bed(n):
    """Low news-tension bed made in code: a dark drone (A1 + E2), a soft 84 bpm pulse and a filtered tick."""
    t = np.arange(n) / SR
    drone = 0.5 * np.sin(2 * np.pi * 55 * t) + 0.3 * np.sin(2 * np.pi * 82.4 * t + 0.4) + 0.12 * np.sin(2 * np.pi * 110 * t)
    drone *= 0.75 + 0.25 * np.sin(2 * np.pi * 0.07 * t)
    beat = 60 / 84
    ph = (t % beat)
    kick = np.sin(2 * np.pi * (48 + 60 * np.exp(-ph * 30)) * ph) * np.exp(-ph * 9)
    rng = np.random.default_rng(3)
    noise = rng.standard_normal(n)
    noise = noise - np.convolve(noise, np.ones(6) / 6, mode="same")         # crude high-pass
    ph2 = ((t + beat / 2) % beat)
    tick = noise * np.exp(-ph2 * 60) * 0.25
    x = 0.32 * drone + 0.55 * kick + tick
    x /= np.abs(x).max() + 1e-6
    return np.stack([x, x], 1).astype(np.float32)


def sad_bed(n):
    """The code-made sad piano (70 bpm), looped with a 2 s crossfade to cover the whole video."""
    x = load_audio(PIANO, 0, None, "loudnorm=I=-18:TP=-2")
    xf = 2 * SR
    out = np.zeros((n + len(x), 2), np.float32)
    pos = 0
    ramp = np.linspace(0, 1, xf)[:, None]
    while pos < n:
        seg = x.copy()
        if pos > 0:
            seg[:xf] *= ramp
        seg[-xf:] *= 1 - ramp
        out[pos:pos + len(seg)] += seg
        pos += len(seg) - xf
    return out[:n]


def build_audio(path_out):
    mix = np.zeros((int((TOTAL + 0.5) * SR), 2), np.float32)
    speech = np.zeros(len(mix), np.float32)
    VO_AF = "highpass=f=90,lowpass=f=9000,afftdn=nf=-30,acompressor=threshold=-20dB:ratio=3:attack=6:release=120:makeup=4,loudnorm=I=-16:TP=-2"
    vo = load_audio(VO, 0, None, VO_AF) * 1.0
    place(mix, vo, VO_AT, fade=0.02)
    speech[int(VO_AT * SR): int((VO_AT + len(vo) / SR) * SR)] = 1
    BYTE_AF = "highpass=f=120,lowpass=f=7000,afftdn=nf=-26,acompressor=threshold=-22dB:ratio=3:attack=8:release=120:makeup=3,loudnorm=I=-17:TP=-2"
    for i, s in enumerate(SHOTS):
        au = s.get("audio")
        if not au:
            continue
        if au[0] == "nat":
            x = load_audio(src(s["clip"]), s["t_in"], s["dur"] + 0.15, "highpass=f=90,loudnorm=I=-20") * au[1]
            place(mix, x, starts[i] - 0.05, fade=0.12)
        else:
            ad = s.get("adur") or s["dur"]
            x = load_audio(src(s["clip"]), s["t_in"], ad, BYTE_AF) * au[1]
            place(mix, x, starts[i], fade=0.05)
            speech[int(starts[i] * SR): int((starts[i] + ad) * SR)] = 1
    bed = sad_bed(len(mix))
    k = int(0.6 * SR)
    duck = np.convolve(speech, np.ones(k) / k, mode="same")
    level = 0.55 * (1 - duck) + 0.16 * duck
    fi = int(1.0 * SR)
    level[:fi] *= np.linspace(0, 1, fi)
    end0 = int(starts[-1] * SR)
    level[end0:] *= np.linspace(1, 0.4, len(level) - end0)
    mix += bed * level[:, None]

    def sfx(name, t, gain):
        place(mix, load_audio(os.path.join(SFX, name)) * gain, max(0.0, t), fade=0.005)

    sfx("whoosh-deep.wav", 0.0, 0.5)
    sfx("boom-hit.wav", 0.15, 0.55)
    for i, s in enumerate(SHOTS):
        if i == 0:
            continue
        if s["trans"] == "whip":
            sfx("whip-pan.wav", starts[i] - 0.12, 0.35)
        elif s["trans"] == "flash":
            sfx("camera-shutter.wav", starts[i] - 0.02, 0.35)
            sfx("boom-hit.wav", starts[i], 0.25)
        if s.get("card") in ("q1", "q2"):
            sfx("punch-hit.wav", starts[i] + 0.2, 0.3)
        if s.get("card") == "who":
            sfx("boom-hit.wav", starts[i] + 1.0, 0.45)
        if s.get("card") == "facts":
            for r in range(len(FACTS)):
                sfx("click.wav", starts[i] + 0.5 + r * 0.55, 0.35)
        if s.get("card") == "summary":
            for r in range(3):
                sfx("punch-hit.wav", starts[i] + 0.2 + r * 0.25, 0.3)
    sfx("whoosh-soft.wav", starts[-1] - 0.2, 0.4)
    mix = mix[: int(TOTAL * SR)]
    tail = int(0.8 * SR)
    mix[-tail:] *= np.linspace(1, 0, tail)[:, None]
    raw = path_out + ".raw.wav"
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with wave.open(raw, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), path_out], check=True)
    os.remove(raw)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", default=None)
    ap.add_argument("--audio-only", action="store_true")
    args = ap.parse_args()
    os.makedirs(os.path.join(HERE, "preview"), exist_ok=True)
    print(f"total {TOTAL:.2f}s, {NFRAMES} frames")
    for i, s in enumerate(SHOTS):
        print(f"  {i:2d} {starts[i]:6.2f}  {s['dur']:4.1f}  {s['note']}")
    if args.frames:
        only = {int(x) for x in args.frames.split(",")}
        for f, fr in render_frames(only):
            Image.fromarray(fr).save(os.path.join(HERE, "preview", f"f_{f:04d}.jpg"), quality=88)
        return
    audio = os.path.join(HERE, "_audio.wav")
    build_audio(audio)
    if args.audio_only:
        return
    silent = os.path.join(HERE, "_silent.mp4")
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-maxrate", "12M", "-bufsize", "24M", "-pix_fmt", "yuv420p", silent],
                         stdin=subprocess.PIPE)
    for f, fr in render_frames():
        p.stdin.write(fr.tobytes())
        if f % 150 == 0:
            print("frame", f, flush=True)
    p.stdin.close()
    p.wait()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", silent, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-shortest", "-movflags", "+faststart", OUT], check=True)
    os.remove(silent)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
