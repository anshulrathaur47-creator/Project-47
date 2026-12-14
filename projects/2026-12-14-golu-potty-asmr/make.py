"""Golu ka Potty Time: a 36 s ASMR kids potty-training reel (1080x1920, 30 fps).

Everything is drawn in code with Pillow (2x supersampled), piped into ffmpeg.
    python3 make.py --frames 30,150,300     # preview stills into build/frames/
    python3 make.py                         # full render -> build/video.mp4 (+ mux with build/mix.wav)
Scene table (seconds):
  S1 0.0-4.5   playroom: blocks, tummy rumbles               (violet-pink)
  S2 4.5-9.0   hallway run to the bathroom sign              (electric blue)
  S3 9.0-13.0  bathroom door opens, potty seat sparkles      (teal-green)
  S4 13.0-18.5 sitting on the potty with a book, "plop"      (magenta-pink)
  S5 18.5-21.5 tissue roll unrolls                           (sunset orange)
  S6 21.5-25.0 flush button, top-down swirl                  (aqua-blue)
  S7 25.0-31.0 washing hands, foam, bubbles, 20 s counter    (teal-cyan)
  S8 31.0-36.0 happy dance, Potty Champ medal, confetti      (violet-gold)
"""
import math, os, sys, subprocess, argparse
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.expanduser("~/.claude/workspace/assets/fonts")
W, H, FPS, DUR = 1080, 1920, 30, 36.0
S = 2                       # supersample
WW, WH = W * S, H * S
OUT = (42, 24, 56)          # outline colour
OW = 5                      # outline width (1x)

_fc = {}


def font(name, size):
    k = (name, size)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(f"{FONTS}/{name}.ttf", size)
    return _fc[k]


# ------------------------------------------------------------------ maths
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def lerp(a, b, u):
    return a + (b - a) * u


def ease(u):                      # easeInOutCubic
    u = clamp(u)
    return 4 * u ** 3 if u < .5 else 1 - (-2 * u + 2) ** 3 / 2


def eout(u):                      # easeOutCubic
    u = clamp(u)
    return 1 - (1 - u) ** 3


def eback(u):                     # easeOutBack
    u = clamp(u)
    c = 1.70158
    return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2


def seg(t, a, b):
    return clamp((t - a) / (b - a))


def hexc(h, a=None):
    h = h.lstrip("#")
    c = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    return c + (a,) if a is not None else c


# ------------------------------------------------------------------ drawing helpers (1x coords)
def P(x):
    return x * S


def ell(d, cx, cy, rx, ry, fill, ol=OUT, w=OW):
    d.ellipse([P(cx - rx), P(cy - ry), P(cx + rx), P(cy + ry)], fill=fill,
              outline=ol, width=int(P(w)) if ol else 0)


def circ(d, cx, cy, r, fill, ol=OUT, w=OW):
    ell(d, cx, cy, r, r, fill, ol, w)


def rrect(d, x0, y0, x1, y1, r, fill, ol=OUT, w=OW):
    d.rounded_rectangle([P(x0), P(y0), P(x1), P(y1)], radius=P(r), fill=fill,
                        outline=ol, width=int(P(w)) if ol else 0)


def poly(d, pts, fill, ol=OUT, w=OW):
    d.polygon([(P(x), P(y)) for x, y in pts], fill=fill, outline=ol, width=int(P(w)) if ol else 0)


def line(d, pts, fill, w):
    d.line([(P(x), P(y)) for x, y in pts], fill=fill, width=int(P(w)), joint="curve")


def ell_pts(cx, cy, rx, ry, ang=0, n=40):
    a = math.radians(ang)
    out = []
    for i in range(n):
        th = 2 * math.pi * i / n
        x, y = rx * math.cos(th), ry * math.sin(th)
        out.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    return out


def capsule(d, x1, y1, x2, y2, r, fill, ol=OUT, w=OW):
    if ol:
        line(d, [(x1, y1), (x2, y2)], ol, 2 * r + 2 * w)
        circ(d, x1, y1, r + w, ol, None)
        circ(d, x2, y2, r + w, ol, None)
    line(d, [(x1, y1), (x2, y2)], fill, 2 * r)
    circ(d, x1, y1, r, fill, None)
    circ(d, x2, y2, r, fill, None)


def arc(d, cx, cy, rx, ry, a0, a1, fill, w):
    d.arc([P(cx - rx), P(cy - ry), P(cx + rx), P(cy + ry)], a0, a1, fill=fill, width=int(P(w)))


def star_pts(cx, cy, r1, r2, n=5, rot=-90):
    pts = []
    for i in range(2 * n):
        r = r1 if i % 2 == 0 else r2
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def sparkle(d, cx, cy, r, col=(255, 255, 255, 235)):
    if r <= 0.5:
        return
    q = r * 0.22
    poly(d, [(cx, cy - r), (cx + q, cy - q), (cx + r, cy), (cx + q, cy + q), (cx, cy + r),
             (cx - q, cy + q), (cx - r, cy), (cx - q, cy - q)], col, None)


def text_c(d, x, y, s, f, fill, stroke=0, sfill=OUT, anchor="mm"):
    d.text((P(x), P(y)), s, font=f, fill=fill, anchor=anchor, stroke_width=int(P(stroke)), stroke_fill=sfill)


def fontS(name, size):                 # font sized for the 2x world
    return font(name, int(size * S))


# ------------------------------------------------------------------ background
PAL = {   # top, bottom, blob colours
    "violet": ("#3b0f6e", "#e2367f", ["#ff5fa2", "#8a5cff", "#ffb347"]),
    "blue":   ("#0b1f8f", "#1fb6ff", ["#4d7cff", "#00e5ff", "#b45cff"]),
    "teal":   ("#06464f", "#1fcf8a", ["#20e3b2", "#2bd5ff", "#c6ff5c"]),
    "magenta": ("#5a0a4f", "#ff4f7b", ["#ff3fb4", "#ff9a5c", "#a35cff"]),
    "sunset": ("#5b1a6b", "#ff8a3d", ["#ffcf3f", "#ff5f7e", "#ff9f43"]),
    "aqua":   ("#0a2a7a", "#24c6dc", ["#3fd0ff", "#5c7cff", "#5cffd8"]),
    "cyan":   ("#08405e", "#2ee6c6", ["#5cfff0", "#3f8cff", "#c45cff"]),
    "gold":   ("#2e0f73", "#ff5f9e", ["#ffd23f", "#ff7ad9", "#7a5cff"]),
}
LR = 8                                   # low-res factor for bg
_gy, _gx = np.mgrid[0:H // LR, 0:W // LR].astype(np.float32)


def bg(pal, t, floor=True, floor_y=1500, seed=0):
    top, bot, blobs = PAL[pal]
    a, b = np.array(hexc(top), np.float32), np.array(hexc(bot), np.float32)
    u = np.clip((_gy / (H / LR)) * 0.85 + (_gx / (W / LR)) * 0.15, 0, 1)[..., None]
    img = a * (1 - u) + b * u
    for i, c in enumerate(blobs):
        ph = seed * 1.7 + i * 2.1
        cx = (0.5 + 0.38 * math.sin(t * 0.35 + ph)) * W / LR
        cy = (0.25 + 0.3 * i + 0.08 * math.cos(t * 0.27 + ph)) * H / LR
        r = (330 + 60 * math.sin(t * .5 + i)) / LR
        g = np.exp(-((_gx - cx) ** 2 + (_gy - cy) ** 2) / (2 * r * r))[..., None]
        img = img + (np.array(hexc(c), np.float32) - img) * g * 0.55
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((WW, WH), Image.BICUBIC).convert("RGB")
    d = ImageDraw.Draw(im, "RGBA")
    if floor:   # glowing perspective grid floor
        vx = W / 2
        d.rectangle([0, P(floor_y), WW, WH], fill=(10, 5, 30, 70))
        for i in range(-9, 10):
            x2 = vx + i * 260
            line(d, [(vx + i * 60, floor_y), (x2, H + 40)], (255, 255, 255, 50), 3)
        k = 0
        while True:
            yy = floor_y + (H - floor_y) * ((k / 7.0) ** 1.8)
            if yy > H:
                break
            line(d, [(0, yy), (W, yy)], (255, 255, 255, 45), 3)
            k += 0.5 + 0.5
        line(d, [(0, floor_y), (W, floor_y)], (255, 255, 255, 120), 5)
    # sparkles
    rs = np.random.default_rng(seed + 11)
    for i in range(22):
        x, y = rs.uniform(30, W - 30), rs.uniform(80, floor_y - 40 if floor else H - 80)
        tw = 0.5 + 0.5 * math.sin(t * rs.uniform(2, 4) + rs.uniform(0, 6))
        sparkle(d, x, y, 6 + 12 * tw * rs.uniform(.4, 1), (255, 255, 255, int(90 + 140 * tw)))
    return im, d


# ------------------------------------------------------------------ Golu the panda
WHITE = (252, 250, 255)
BLACK = (34, 26, 44)
SHIRT = hexc("#ffb020")
SHORTS = hexc("#2f7bff")
PINK = (255, 150, 180)
RED = (225, 60, 90)


def eyes(d, hx, hy, s, expr, look=(0, 0), blink=False):
    for side in (-1, 1):
        ex, ey = hx + side * 72 * s, hy + 2 * s
        poly(d, ell_pts(ex, ey, 52 * s, 66 * s, side * 28), BLACK, OUT, 3)
        if blink or expr in ("relief",):
            arc(d, ex, ey + 6 * s, 26 * s, 18 * s, 20, 160, WHITE, 7 * s)
        elif expr in ("laugh",):
            arc(d, ex, ey + 14 * s, 26 * s, 22 * s, 200, 340, WHITE, 8 * s)
        elif expr == "strain":
            k = side
            line(d, [(ex - 22 * s * k, ey - 16 * s), (ex + 14 * s * k, ey), (ex - 22 * s * k, ey + 16 * s)], WHITE, 7 * s)
        else:
            big = 34 if expr == "surprised" else 30
            circ(d, ex, ey, big * s, WHITE, None)
            pr = 11 if expr == "surprised" else 19
            px, py = ex + look[0] * 8 * s, ey + look[1] * 8 * s
            circ(d, px, py, pr * s, (20, 14, 30), None)
            circ(d, px + 7 * s, py - 8 * s, 6 * s, WHITE, None)
            circ(d, px - 6 * s, py + 7 * s, 3 * s, WHITE, None)


def mouth(d, hx, hy, s, expr, talk=0.0):
    mx, my = hx, hy + 92 * s
    if expr in ("happy", "wink"):
        arc(d, mx - 14 * s, my - 8 * s, 14 * s, 12 * s, 10, 170, OUT, 5 * s)
        arc(d, mx + 14 * s, my - 8 * s, 14 * s, 12 * s, 10, 170, OUT, 5 * s)
    elif expr == "surprised":
        ell(d, mx, my + 6 * s, 15 * s, (19 + 5 * talk) * s, RED, OUT, 4 * s)
    elif expr == "strain":
        pts = [(mx - 34 * s + i * 8.5 * s, my + (5 if i % 2 else -5) * s) for i in range(9)]
        line(d, pts, OUT, 5 * s)
    else:   # relief / laugh: open smile
        d.chord([P(mx - 38 * s), P(my - 26 * s), P(mx + 38 * s), P(my + 34 * s)], 0, 180,
                fill=RED, outline=OUT, width=int(P(4 * s)))
        d.chord([P(mx - 20 * s), P(my + 8 * s), P(mx + 20 * s), P(my + 32 * s)], 180, 360, fill=PINK)


def panda(d, fx, fy, s=1.0, expr="happy", armL=10, armR=10, walk=None, bob=0.0, sit=False,
          look=(0, 0), blink=False, hold=None, lean=0.0, legswing=0.0, sweat=False, behind_arms=False):
    """Draw Golu with feet centre at (fx, fy). Angles in degrees from straight down, + = outward/up."""
    by = fy - (150 if sit else 190) * s - bob
    hx, hy = fx + lean * 30 * s, by - 255 * s
    # legs
    if not sit:
        for side in (-1, 1):
            ph = 0 if walk is None else walk + (0 if side < 0 else math.pi)
            dx = 0 if walk is None else math.sin(ph) * 46 * s
            lift = 0 if walk is None else max(0, math.cos(ph)) * 34 * s
            hip = (fx + side * 52 * s, by + 70 * s)
            foot = (fx + side * 60 * s + dx, fy - 26 * s - lift)
            capsule(d, *hip, *foot, 36 * s, BLACK)
            ell(d, foot[0] + side * 6 * s, foot[1] + 8 * s, 50 * s, 30 * s, BLACK)
            ell(d, foot[0] + side * 6 * s, foot[1] + 12 * s, 22 * s, 11 * s, PINK, None)

    def arm(side, ang, front):
        sx, sy = fx + side * 98 * s + lean * 10 * s, by - 55 * s
        a = math.radians(ang)
        ex, ey = sx + side * math.sin(a) * 125 * s, sy + math.cos(a) * 125 * s
        capsule(d, sx, sy, ex, ey, 31 * s, BLACK)
        circ(d, ex, ey, 36 * s, BLACK)
        return ex, ey
    if behind_arms:
        arm(-1, armL, False)
        arm(1, armR, False)
    # body (shirt + shorts)
    ell(d, fx + lean * 12 * s, by, 128 * s, 140 * s, SHIRT)
    d.chord([P(fx + lean * 12 * s - 128 * s), P(by - 140 * s), P(fx + lean * 12 * s + 128 * s), P(by + 140 * s)],
            25, 155, fill=SHORTS, outline=OUT, width=int(P(OW)))
    poly(d, star_pts(fx + lean * 12 * s, by - 40 * s, 34 * s, 15 * s), hexc("#ff4f7b"), OUT, 3)
    paws = None
    if not behind_arms:
        paws = (arm(-1, armL, True), arm(1, armR, True))
    # head
    for side in (-1, 1):
        circ(d, hx + side * 132 * s, hy - 128 * s, 58 * s, BLACK)
        circ(d, hx + side * 132 * s, hy - 128 * s, 30 * s, (90, 70, 110), None)
    circ(d, hx, hy, 178 * s, WHITE)
    # cheeks
    for side in (-1, 1):
        ell(d, hx + side * 118 * s, hy + 72 * s, 30 * s, 17 * s, PINK, None)
    eyes(d, hx, hy, s, expr, look, blink)
    ell(d, hx, hy + 58 * s, 24 * s, 16 * s, BLACK, None)
    circ(d, hx - 7 * s, hy + 52 * s, 5 * s, (120, 110, 140), None)
    mouth(d, hx, hy, s, expr)
    if expr == "surprised":     # eyebrows up
        for side in (-1, 1):
            arc(d, hx + side * 78 * s, hy - 70 * s, 26 * s, 12 * s, 200, 340, OUT, 6 * s)
    if sweat:
        poly(d, [(hx + 175 * s, hy - 60 * s), (hx + 160 * s, hy - 20 * s), (hx + 190 * s, hy - 20 * s)], hexc("#7fd8ff"), OUT, 3)
        circ(d, hx + 175 * s, hy - 15 * s, 16 * s, hexc("#7fd8ff"), OUT, 3)
    return {"head": (hx, hy), "body": (fx, by), "paws": paws}


def sit_legs(d, fx, by, s, swing, front_y):
    for side in (-1, 1):
        sw = math.sin(swing + (0 if side < 0 else 1.3)) * 22 * s
        hip = (fx + side * 62 * s, front_y)
        foot = (fx + side * 70 * s + sw * 0.3, front_y + 95 * s + sw)
        capsule(d, *hip, *foot, 34 * s, BLACK)
        ell(d, foot[0], foot[1] + 16 * s, 44 * s, 28 * s, BLACK)
        ell(d, foot[0], foot[1] + 22 * s, 20 * s, 10 * s, PINK, None)


# ------------------------------------------------------------------ props
def toilet_icon(d, cx, cy, s, col=WHITE, ol=OUT):
    rrect(d, cx - 30 * s, cy - 60 * s, cx + 30 * s, cy - 18 * s, 8 * s, col, ol, 3)
    d.chord([P(cx - 46 * s), P(cy - 40 * s), P(cx + 46 * s), P(cy + 30 * s)], 0, 180, fill=col,
            outline=ol, width=int(P(3)))
    rrect(d, cx - 46 * s, cy - 12 * s, cx + 46 * s, cy + 2 * s, 6 * s, col, ol, 3)
    poly(d, [(cx - 22 * s, cy + 25 * s), (cx + 22 * s, cy + 25 * s), (cx + 16 * s, cy + 52 * s), (cx - 16 * s, cy + 52 * s)], col, ol, 3)


def kid_toilet(d, cx, top, s, seat=hexc("#8fd3ff"), part="all"):
    """Front view. part: 'back' (tank + seat ring) or 'front' (bowl front) or 'all'."""
    if part in ("back", "all"):
        rrect(d, cx - 140 * s, top - 250 * s, cx + 140 * s, top - 40 * s, 30 * s, WHITE)
        rrect(d, cx - 155 * s, top - 270 * s, cx + 155 * s, top - 230 * s, 16 * s, WHITE)
        circ(d, cx, top - 250 * s, 20 * s, hexc("#c9d6ff"))
        ell(d, cx, top, 190 * s, 52 * s, seat)
        ell(d, cx, top + 4 * s, 130 * s, 28 * s, hexc("#2b6fa8"), OUT, 3)
    if part in ("front", "all"):
        pts = [(cx - 190 * s, top + 8 * s), (cx + 190 * s, top + 8 * s), (cx + 150 * s, top + 150 * s),
               (cx + 90 * s, top + 220 * s), (cx - 90 * s, top + 220 * s), (cx - 150 * s, top + 150 * s)]
        poly(d, pts, WHITE)
        d.chord([P(cx - 190 * s), P(top - 44 * s), P(cx + 190 * s), P(top + 60 * s)], 0, 180, fill=seat,
                outline=OUT, width=int(P(OW)))
        rrect(d, cx - 110 * s, top + 215 * s, cx + 110 * s, top + 245 * s, 10 * s, WHITE)
        arc(d, cx - 60 * s, top + 120 * s, 40 * s, 30 * s, 200, 260, (255, 255, 255), 6)


def block(d, x, y, sz, col, letter, ang=0):
    pts = [(x + dx * math.cos(math.radians(ang)) - dy * math.sin(math.radians(ang)),
            y + dx * math.sin(math.radians(ang)) + dy * math.cos(math.radians(ang)))
           for dx, dy in [(-sz, -sz), (sz, -sz), (sz, sz), (-sz, sz)]]
    poly(d, pts, col)
    text_c(d, x, y + 4, letter, fontS("Poppins-Black", int(sz * 1.2)), WHITE, 2)


def bubble(d, x, y, r, a=200):
    circ(d, x, y, r, (210, 240, 255, int(a * 0.35)), (255, 255, 255, a), max(2, r * 0.08))
    arc(d, x, y, r * 0.65, r * 0.65, 200, 260, (255, 255, 255, a), max(2, r * 0.12))
    circ(d, x + r * .35, y - r * .4, r * .12, (255, 255, 255, a), None)


def burst(d, cx, cy, r, col, txt, ang=-6, size=90):
    poly(d, star_pts(cx, cy, r, r * 0.72, 12, ang), col)
    text_c(d, cx, cy + 4, txt, fontS("Poppins-Black", size), WHITE, 5)


# ------------------------------------------------------------------ scenes
# each returns (world RGB image at 2x, camera tuple (zoom, rot_deg, focus_x, focus_y))
def s1_playroom(t, T):
    im, d = bg("violet", T, floor_y=1180, seed=1)
    # toys
    stack = [(hexc("#ff4f7b"), "A"), (hexc("#3fd0ff"), "B"), (hexc("#ffd23f"), "C")]
    for i, (c, l) in enumerate(stack):
        drop = eout(seg(t, 0.2 + i * .6, 0.55 + i * .6))
        y = lerp(500, 1112 - i * 120, drop) if drop > 0 else -300
        if drop > 0:
            block(d, 230 + (i % 2) * 8, y, 58, c, l, (i - 1) * 4)
    circ(d, 880, 1125, 70, hexc("#ff5f7e"))
    arc(d, 880, 1125, 70, 30, 0, 180, WHITE, 8)
    surprise = t > 2.05
    shake = math.sin(t * 60) * 10 * clamp(1 - abs(t - 2.6) / 0.6) if surprise else 0
    p = panda(d, 600 + shake, 1200, 1.0, "surprised" if surprise else "happy",
              armL=30 if not surprise else 150, armR=20 if not surprise else 150,
              bob=4 * math.sin(t * 5), look=(-1, 0.3) if not surprise else (0, 0),
              blink=(0.9 < t < 1.0))
    if surprise:   # "!" sign and tummy swirl
        k = eback(seg(t, 2.1, 2.45))
        hx, hy = p["head"]
        if k > 0:
            burst(d, hx + 230, hy - 210, 85 * k, hexc("#ffd23f"), "!", 8, int(110 * k) + 1)
        bx, by = p["body"]
        for j in range(3):   # swirl lines on tummy
            r = 30 + j * 22
            a0 = (t * 400 + j * 90) % 360
            arc(d, bx, by + 20, r, r * .8, a0, a0 + 200, (120, 60, 200, 210), 6)
    z = lerp(1.0, 1.12, ease(seg(t, 0, 2.0))) + (0.12 * eback(seg(t, 2.05, 2.4)) if surprise else 0)
    return im, (z, -2 if surprise else 0, 600, 900 if not surprise else 840)


def s2_hallway(t, T):
    im, d = bg("blue", T, floor_y=1220, seed=2)
    scroll = t * 330
    # wall frames passing (parallax)
    for i in range(6):
        x = 200 + i * 520 - scroll * 0.9
        if -300 < x < W + 300:
            rrect(d, x - 120, 370, x + 120, 610, 20, (255, 255, 255, 60), (255, 255, 255, 140), 4)
            poly(d, star_pts(x, 490, 55, 24), (255, 210, 63, 200), None) if i % 2 else circ(d, x, 490, 50, (255, 95, 158, 200), None)
    # bathroom sign arriving
    sx = 1500 - scroll * 1.0 + 80
    if sx < W + 300:
        rrect(d, sx - 8, 700, sx + 8, 1220, 6, (220, 230, 255))
        rrect(d, sx - 190, 530, sx + 190, 780, 34, hexc("#ffffff"))
        toilet_icon(d, sx - 95, 645, 1.1, hexc("#3fd0ff"))
        poly(d, [(sx + 20, 620), (sx + 100, 620), (sx + 100, 590), (sx + 160, 650), (sx + 100, 710), (sx + 100, 680), (sx + 20, 680)], hexc("#ff4f7b"))
        text_c(d, sx, 750, "BATHROOM", fontS("Poppins-Black", 44), hexc("#2b2b6a"))
    feet = 6.9 < T < 8.0
    walk = t * 11
    p = panda(d, 470, 1250, 0.95, "strain" if t < 2.4 else "happy", armL=35 + 25 * math.sin(walk),
              armR=35 - 25 * math.sin(walk), walk=walk, bob=abs(math.sin(walk)) * 16, lean=0.5, sweat=t < 2.4)
    # speed lines
    for i in range(6):
        y = 820 + i * 70
        x0 = (300 - (t * 900 + i * 170) % 500)
        line(d, [(x0, y), (x0 + 120, y)], (255, 255, 255, 140), 6)
    if feet:   # feet close-up, low angle
        return im, (3.0, 6, 470, 1190)
    return im, (1.12, -5, 520, 860)


def door(d, cx, top, w, h, open_u):
    """Door hinged on the left; open_u 0..1."""
    x0 = cx - w / 2
    rrect(d, x0 - 24, top - 24, x0 + w + 24, top + h, 26, hexc("#ffe9f4"))
    # inside light
    d.rectangle([P(x0), P(top), P(x0 + w), P(top + h)], fill=hexc("#fff6c9"))
    glow = open_u
    for r in range(5, 0, -1):
        circ(d, cx, top + h * .62, 60 * r * glow + 1, (255, 240, 150, int(40 * glow)), None)
    if open_u > 0.05:
        kid_toilet(d, cx + 20, top + h * 0.72, 0.7)
        for i in range(4):
            sparkle(d, cx - 120 + i * 80, top + h * .45 + (i % 2) * 60, 26 * glow * (0.6 + .4 * math.sin(i + open_u * 9)))
    ex = x0 + w * (1 - 0.88 * open_u)
    grow = 40 * open_u
    poly(d, [(x0, top), (ex, top - grow), (ex, top + h + grow), (x0, top + h)], hexc("#ff7aa8"))
    if open_u < 0.6:
        circ(d, lerp(x0 + w - 50, ex - 20, open_u), top + h * .52, 18, hexc("#ffd23f"))
        rrect(d, lerp(x0 + w / 2 - 70, x0 + (ex - x0) / 2 - 70 * (1 - open_u), open_u), top + 120,
              lerp(x0 + w / 2 + 70, x0 + (ex - x0) / 2 + 70 * (1 - open_u), open_u), top + 260, 20, WHITE, OUT, 3)
        toilet_icon(d, lerp(x0 + w / 2, x0 + (ex - x0) / 2, open_u), top + 195, 0.85 * (1 - open_u * .8), hexc("#3fd0ff"))


def s3_door(t, T):
    im, d = bg("teal", T, floor_y=1240, seed=3)
    ou = ease(seg(t, 0.35, 1.4))
    door(d, 600, 400, 520, 840, ou)
    seen = t > 1.5
    p = panda(d, 250, 1270, 0.82, "surprised" if 0.8 < t < 1.6 else ("laugh" if seen else "happy"),
              armL=20 + (140 if seen else 0) * eback(seg(t, 1.5, 1.8)), armR=25 + (140 if seen else 0) * eback(seg(t, 1.55, 1.85)),
              bob=6 * abs(math.sin(t * 7)) if seen else 0, look=(1, -0.2))
    if seen:
        k = eback(seg(t, 1.7, 2.0))
        hx, hy = p["head"]
        # heart sign above head
        if k > 0:
            hs = 50 * k
            hx2, hy2 = hx + 40, hy - 260
            circ(d, hx2 - hs * .5, hy2, hs * .55, hexc("#ff4f7b"), OUT, 4)
            circ(d, hx2 + hs * .5, hy2, hs * .55, hexc("#ff4f7b"), OUT, 4)
            poly(d, [(hx2 - hs * 1.02, hy2 + hs * .12), (hx2 + hs * 1.02, hy2 + hs * .12), (hx2, hy2 + hs * 1.2)], hexc("#ff4f7b"), None)
    z = lerp(1.35, 1.05, ease(seg(t, 0, 1.2)))
    return im, (z, 0, 520, 880)


def s4_potty(t, T):
    im, d = bg("magenta", T, floor=False, seed=4)
    # tile wall hint
    for i in range(8):
        line(d, [(0, 900 + i * 140), (W, 900 + i * 140)], (255, 255, 255, 30), 3)
        line(d, [(i * 160, 900), (i * 160, H)], (255, 255, 255, 30), 3)
    seat_top = 960
    sit_in = eout(seg(t, 0.0, 0.5))
    kid_toilet(d, 540, seat_top, 1.25, part="back")
    straining = 2.6 < t < 3.35
    relief = t >= 3.35
    expr = "strain" if straining else ("relief" if relief else "happy")
    fy = seat_top + 120 - (1 - sit_in) * 140
    # body sits behind bowl front
    reading = t < 2.6 or t > 4.2
    p = panda(d, 540, fy, 1.0, expr, armL=-35 if reading else 60, armR=-35 if reading else 60,
              sit=True, bob=2 * math.sin(t * 4), look=(0, 0.8) if reading else (0, 0), sweat=straining,
              blink=(1.6 < t < 1.7))
    kid_toilet(d, 540, seat_top, 1.25, part="front")
    sit_legs(d, 540, p["body"][1], 1.0, t * 5, seat_top + 20)
    if reading:     # picture book in paws
        bx, by = 540, p["body"][1] - 40
        flip = 0.7 < t < 0.95 or 1.5 < t < 1.75
        poly(d, [(bx - 150, by - 90), (bx, by - 70), (bx, by + 60), (bx - 150, by + 40)], hexc("#fff3d6"))
        poly(d, [(bx + 150, by - 90), (bx, by - 70), (bx, by + 60), (bx + 150, by + 40)], hexc("#fff3d6"))
        poly(d, star_pts(bx - 75, by - 15, 38, 16), hexc("#ffd23f"), OUT, 3)
        circ(d, bx + 75, by - 15, 34, hexc("#3fd0ff"), OUT, 3)
        if flip:
            poly(d, [(bx, by - 70), (bx + 90, by - 120), (bx + 90, by + 10), (bx, by + 60)], hexc("#ffe0b0"))
        for side in (-1, 1):
            circ(d, bx + side * 150, by - 10, 36, BLACK)
    if t > 3.3:     # PLOP sign + droplets behind rim
        k = eback(seg(t, 3.35, 3.65))
        for i in range(5):
            u = seg(t, 3.35 + i * .04, 3.9 + i * .04)
            if 0 < u < 1:
                x = 540 + (i - 2) * 60
                y = seat_top - 20 - math.sin(u * math.pi) * (80 + 30 * (i % 2))
                circ(d, x, y, 14, hexc("#7fd8ff"), OUT, 3)
        if k > 0:
            burst(d, 830, 740, 120 * k, hexc("#3fd0ff"), "PLOP!", 6, max(1, int(58 * k)))
        if relief:
            hx, hy = p["head"]
            for i in range(5):
                a = t * 1.5 + i * 1.25
                sparkle(d, hx + math.cos(a) * 230, hy - 40 + math.sin(a) * 150, 22 + 8 * math.sin(t * 6 + i))
    # camera: close-up, slow push, slight dutch on strain
    z = lerp(1.15, 1.3, ease(seg(t, 0, 5.5)))
    rot = 3 * math.sin(t * 30) * (1 if straining else 0)
    return im, (z, rot, 540, 860)


def s5_tissue(t, T):
    im, d = bg("sunset", T, floor=False, seed=5)
    # holder
    rrect(d, 260, 560, 820, 610, 25, hexc("#dfe6ff"))
    rrect(d, 230, 520, 280, 650, 20, hexc("#b9c4f0"))
    rx, ry = 540, 800
    roll_r = 170
    rrect(d, rx - 230, ry - roll_r, rx + 230, ry + roll_r, 60, WHITE)
    # roll stripes rotate
    for i in range(6):
        yy = ry - roll_r + ((i * 70 + t * 260) % (2 * roll_r))
        line(d, [(rx - 200, yy), (rx + 200, yy)], (230, 220, 240), 5)
    ell(d, rx - 230, ry, 40, roll_r, hexc("#f3eefc"))
    ell(d, rx - 230, ry, 16, 40, hexc("#c9b8a6"))
    # strip unrolling down
    L = 150 + 700 * ease(seg(t, 0.2, 2.6))
    sway = 15 * math.sin(t * 4)
    x0, x1 = rx - 180, rx + 180
    top = ry + roll_r - 30
    poly(d, [(x0, top), (x1, top), (x1 + sway, top + L), (x0 + sway, top + L)], WHITE)
    k = 0
    while k * 150 < L - 40:
        yy = top + 120 + k * 150
        for j in range(12):
            xx = x0 + 15 + j * 30 + sway * (yy - top) / L
            line(d, [(xx, yy), (xx + 14, yy)], (200, 190, 215), 4)
        k += 1
    # Golu's paw pulling the end
    px, py = rx + sway, top + L + 20
    circ(d, px - 60, py, 50, BLACK)
    circ(d, px + 60, py, 50, BLACK)
    for side in (-1, 1):
        for j in range(3):
            circ(d, px + side * 60 - 25 + j * 25, py - 38, 12, PINK, None)
    return im, (lerp(1.05, 1.2, ease(seg(t, 0, 3))), -3, 540, 1000)


def s6a_button(t, T):
    im, d = bg("aqua", T, floor=False, seed=6)
    rrect(d, 120, 700, 960, 1400, 80, WHITE)
    rrect(d, 120, 700, 960, 820, 60, hexc("#eef3ff"))
    press = 1 - 0.18 * math.sin(math.pi * seg(t, 0.25, 0.55))
    circ(d, 540, 760, 180, hexc("#c9d6ff"))
    circ(d, 540, 760, 150 * press, hexc("#9fb6ff"))
    text_c(d, 540, 760, "FLUSH", fontS("Poppins-Black", int(48 * press) + 1), WHITE, 3)
    px = 540
    py = lerp(1700, 800, eout(seg(t, 0, 0.3))) if t < 0.55 else lerp(800, 1700, ease(seg(t, 0.6, 0.8)))
    capsule(d, px + 40, py + 60, px + 160, py + 500, 60, BLACK)
    circ(d, px + 20, py + 40, 75, BLACK)
    return im, (lerp(1.1, 1.3, seg(t, 0, .8)), 4, 540, 900)


def s6b_swirl(t, T):
    im, d = bg("aqua", T, floor=False, seed=7)
    cx, cy = 540, 960
    ell(d, cx, cy, 470, 560, WHITE)
    ell(d, cx, cy, 380, 460, hexc("#8fd3ff"))
    lvl = 1 - 0.35 * math.sin(math.pi * seg(t, 0, 2.8))
    ell(d, cx, cy + 40, 300 * lvl + 20, 360 * lvl + 20, hexc("#3fa9ff"), OUT, 3)
    for j in range(4):    # spiral arms
        for k in range(26):
            u = k / 26
            a = j * math.pi / 2 + u * 4.5 + t * 6
            r = (1 - u) * 300 * lvl
            x, y = cx + math.cos(a) * r, cy + 40 + math.sin(a) * r * 1.2
            circ(d, x, y, 10 * (1 - u) + 3, (255, 255, 255, 200), None)
    circ(d, cx, cy + 40, 40 * (0.6 + 0.4 * lvl), hexc("#1d5fbf"), None)
    if t > 2.3:
        k = eback(seg(t, 2.3, 2.6))
        burst(d, 820, 470, 120 * k + 1, hexc("#20e3b2"), "CLEAN!", -8, max(1, int(46 * k)))
        for i in range(6):
            sparkle(d, cx + math.cos(i) * 420, cy + math.sin(i * 1.7) * 480, 26 * k)
    return im, (1.08, -t * 20, cx, cy + 40)


def s7_wash(t, T):
    im, d = bg("cyan", T, floor=False, seed=8)
    # sink
    rrect(d, 80, 1180, 1000, 1500, 90, WHITE)
    ell(d, 540, 1230, 400, 90, hexc("#cfe8ff"))
    ell(d, 540, 1250, 60, 18, hexc("#90a6c8"), None)
    # tap
    rrect(d, 500, 380, 580, 600, 30, hexc("#dfe6ff"))
    rrect(d, 380, 330, 700, 400, 34, hexc("#dfe6ff"))
    rrect(d, 380, 330, 450, 640, 30, hexc("#dfe6ff"))
    circ(d, 540, 340, 45, hexc("#ff4f7b"))
    # soap bottle
    pump = 0.0 if not (0.6 < t < 1.1) else math.sin(math.pi * seg(t, 0.6, 1.1))
    rrect(d, 800, 880 + 20 * pump, 840, 960, 10, hexc("#ffd23f"))
    rrect(d, 760, 860 + 20 * pump, 900, 890 + 20 * pump, 12, hexc("#ffd23f"))
    rrect(d, 740, 960, 960, 1200, 50, hexc("#ff7ad9"))
    text_c(d, 850, 1080, "SOAP", fontS("Poppins-Black", 40), WHITE, 3)
    # water stream
    on = seg(t, 0.15, 0.5)
    if on > 0:
        top, bot = 640, lerp(640, 1240, on)
        for i in range(3):
            off = 8 * math.sin(t * 20 + i * 2)
            d.rectangle([P(395 + i * 18 + off), P(top), P(455 + i * 10 + off), P(bot)], fill=(140, 210, 255, 110))
        for i in range(6):
            yy = top + ((t * 900 + i * 110) % max(1, bot - top))
            line(d, [(420, yy), (420, yy + 40)], (255, 255, 255, 200), 5)
    # paws rubbing + foam
    foam = eout(seg(t, 1.2, 2.6))
    for side in (-1, 1):
        a = t * 9 * side
        px, py = 470 + side * 90 + math.cos(a) * 40, 880 + math.sin(a) * 30
        capsule(d, px + side * 60, py + 110, px + side * 200, py + 420, 48, BLACK)
        circ(d, px, py, 70, BLACK)
    for i in range(int(14 * foam)):
        a = i * 2.39
        r = 60 + (i % 5) * 18
        circ(d, 470 + math.cos(a + t) * r * 1.3, 880 + math.sin(a + t) * r * 0.8, 28 + (i % 3) * 10,
             (255, 255, 255, 235), (200, 220, 255), 3)
    # bubbles float & pop
    rs = np.random.default_rng(81)
    for i in range(18):
        born = 1.6 + i * 0.22
        life = rs.uniform(1.2, 2.0)
        u = (t - born) / life
        if 0 <= u < 1:
            x = 470 + rs.uniform(-260, 260) + 30 * math.sin(t * 3 + i)
            y = 860 - u * rs.uniform(500, 700)
            bubble(d, x, y, rs.uniform(26, 58) * (0.6 + 0.4 * eout(u * 4)))
        elif 1 <= u < 1.15:
            x = 470 + rs.uniform(-260, 260) + 30 * math.sin(t * 3 + i)
            y = 860 - rs.uniform(500, 700)
            rr = 40 + 200 * (u - 1)
            for k in range(8):
                ang = k * math.pi / 4
                line(d, [(x + math.cos(ang) * rr * .6, y + math.sin(ang) * rr * .6),
                         (x + math.cos(ang) * rr, y + math.sin(ang) * rr)], (255, 255, 255, 220), 5)
    # 20 second timer
    tc = seg(t, 0.8, 5.6)
    cx, cy = 840, 560
    circ(d, cx, cy, 110, (20, 20, 50, 170), (255, 255, 255, 200), 4)
    d.arc([P(cx - 92), P(cy - 92), P(cx + 92), P(cy + 92)], -90, -90 + 360 * tc, fill=hexc("#ffd23f"), width=P(16))
    text_c(d, cx, cy - 8, str(max(0, 20 - int(tc * 20))), fontS("Poppins-Black", 70), WHITE)
    text_c(d, cx, cy + 52, "sec", fontS("Poppins-Bold", 26), WHITE)
    z = lerp(1.0, 1.12, ease(seg(t, 0, 6)))
    return im, (z, 2 * math.sin(t * .8), 540, 900)


def s8_party(t, T):
    im, d = bg("gold", T, floor_y=1230, seed=9)
    # confetti
    rs = np.random.default_rng(99)
    cols = [hexc(c) for c in ("#ffd23f", "#ff4f7b", "#3fd0ff", "#20e3b2", "#ff9a5c", "#b45cff")]
    for i in range(70):
        st = rs.uniform(0, 1.4)
        if t < st:
            continue
        x = rs.uniform(0, W) + 40 * math.sin(t * 2 + i)
        y = -60 + (t - st) * rs.uniform(260, 480)
        if y > H:
            continue
        ang = t * rs.uniform(2, 6) + i
        w2, h2 = rs.uniform(10, 18), rs.uniform(5, 9)
        pts = [(x + math.cos(ang) * dx - math.sin(ang) * dy, y + math.sin(ang) * dx + math.cos(ang) * dy)
               for dx, dy in [(-w2, -h2), (w2, -h2), (w2, h2), (-w2, h2)]]
        poly(d, pts, cols[i % 6], None)
    beat = t * 4.2
    p = panda(d, 540, 1260, 1.05, "laugh" if (t % 1.4) < 1.0 else "wink",
              armL=150 + 25 * math.sin(beat), armR=150 - 25 * math.sin(beat), bob=abs(math.sin(beat)) * 40,
              lean=0.35 * math.sin(beat / 2), walk=None)
    # medal on chest
    k = eout(seg(t, 0.4, 1.2))
    bx, by = p["body"]
    my = lerp(-200, by - 20, k)
    if k < 0.98:   # still falling: ribbon trails up off-screen, behind nothing
        line(d, [(bx - 30, my - 60), (bx - 30, -100)], hexc("#ff4f7b"), 18)
        line(d, [(bx + 30, my - 60), (bx + 30, -100)], hexc("#ff4f7b"), 18)
    else:
        line(d, [(bx - 70, by - 135), (bx, my - 60), (bx + 70, by - 135)], hexc("#ff4f7b"), 22)
    circ(d, bx, my + 10, 70, hexc("#ffd23f"))
    poly(d, star_pts(bx, my + 10, 46, 20), hexc("#ff9a00"), OUT, 3)
    # ribbon banner
    kb = eback(seg(t, 1.0, 1.5))
    if kb > 0.04:
        hx, hy = p["head"]
        cy = 455
        poly(d, [(80, cy - 70 * kb), (1000, cy - 70 * kb), (960, cy), (1000, cy + 70 * kb), (80, cy + 70 * kb), (120, cy)], hexc("#ff4f7b"))
        text_c(d, 540, cy + 4, "POTTY CHAMP!", fontS("Poppins-Black", max(1, int(84 * kb))), WHITE, 5)
    for i in range(8):
        a = t * 1.2 + i * .785
        sparkle(d, 540 + math.cos(a) * 420, 800 + math.sin(a) * 380, 20 + 10 * math.sin(t * 5 + i))
    z = lerp(1.25, 1.02, eout(seg(t, 0, 1.0)))
    return im, (z, 0, 540, 960)


SCENES = [  # start, end, fn
    (0.0, 4.5, s1_playroom),
    (4.5, 9.0, s2_hallway),
    (9.0, 13.0, s3_door),
    (13.0, 18.5, s4_potty),
    (18.5, 21.5, s5_tissue),
    (21.5, 22.4, s6a_button),
    (22.4, 25.0, s6b_swirl),
    (25.0, 31.0, s7_wash),
    (31.0, 36.0, s8_party),
]


def render_scene(i, T):
    st, en, fn = SCENES[i]
    T = clamp(T, st, en - 1e-3)
    im, (z, rot, fx, fy) = fn(T - st, T)
    # camera: output centre -> focus, zoom z, rotate rot. Need z large enough to hide corners when tilted.
    a = math.radians(rot)
    c_, s_ = abs(math.cos(a)), abs(math.sin(a))
    z = max(z, (c_ * W + s_ * H) / W, (s_ * W + c_ * H) / H) * 1.005
    ca, sa = math.cos(a) / z, math.sin(a) / z
    cx, cy = WW / 2, WH / 2
    fxs, fys = P(fx), P(fy)
    # keep inside world
    half_w, half_h = (c_ * WW + s_ * WH) / 2 / z, (s_ * WW + c_ * WH) / 2 / z
    fxs = clamp(fxs, half_w, WW - half_w)
    fys = clamp(fys, half_h, WH - half_h)
    data = (ca, sa, fxs - ca * cx - sa * cy, -sa, ca, fys + sa * cx - ca * cy)
    out = im.transform((WW, WH), Image.AFFINE, data, resample=Image.BICUBIC)
    return out.reduce(S)


def scene_at(T):
    for i, (st, en, _) in enumerate(SCENES):
        if st <= T < en:
            return i
    return len(SCENES) - 1


# ------------------------------------------------------------------ transitions (screen space, 1x)
def dir_blur(im, k, horiz=True):
    if k <= 1:
        return im
    w, h = im.size
    if horiz:
        return im.resize((max(1, int(w / k)), h), Image.BILINEAR).resize((w, h), Image.BILINEAR)
    return im.resize((w, max(1, int(h / k))), Image.BILINEAR).resize((w, h), Image.BILINEAR)


def shift(im, dx, dy):
    out = Image.new("RGB", im.size, (0, 0, 0))
    out.paste(im, (int(dx), int(dy)))
    return out


def zoom_img(im, z, rot=0):
    w, h = im.size
    a = math.radians(rot)
    z = max(z, abs(math.cos(a)) + abs(math.sin(a)) * h / w)
    ca, sa = math.cos(a) / z, math.sin(a) / z
    cx, cy = w / 2, h / 2
    return im.transform((w, h), Image.AFFINE, (ca, sa, cx - ca * cx - sa * cy, -sa, ca, cy + sa * cx - ca * cy), Image.BILINEAR)


TRANS = [  # time, half-width, kind
    (4.5, 0.22, "whip"),
    (9.0, 0.25, "zoom"),
    (13.0, 0.3, "iris"),
    (18.5, 0.25, "vswipe"),
    (21.5, 0.12, "flash"),
    (22.4, 0.2, "zoom"),
    (25.0, 0.3, "spin"),
    (31.0, 0.15, "flash"),
]


def frame(T):
    for (tc, hw, kind) in TRANS:
        if tc - hw <= T < tc + hw:
            i_out, i_in = scene_at(tc - 1e-3), scene_at(tc + 1e-3)
            u = (T - (tc - hw)) / (2 * hw)       # 0..1 across the transition
            A = render_scene(i_out, T) if u < 0.5 or kind in ("iris",) else None
            B = render_scene(i_in, T) if u >= 0.5 or kind in ("iris",) else None
            if kind in ("whip", "vswipe"):     # push: outgoing and incoming move together, blur peaks mid-way
                A = A or render_scene(i_out, T)
                B = B or render_scene(i_in, T)
                k = ease(u)
                blur = 1 + 34 * math.sin(math.pi * u) ** 2
                canvas = Image.new("RGB", (W, H))
                if kind == "whip":
                    canvas.paste(A, (int(-k * W), 0))
                    canvas.paste(B, (int(W - k * W), 0))
                    return dir_blur(canvas, blur)
                canvas.paste(A, (0, int(-k * H)))
                canvas.paste(B, (0, int(H - k * H)))
                return dir_blur(canvas, blur, False)
            if kind == "zoom":
                if u < .5:
                    k = ease(u * 2)
                    im = zoom_img(A, 1 + 2.5 * k).filter(ImageFilter.GaussianBlur(10 * k))
                else:
                    k = 1 - ease((u - .5) * 2)
                    im = zoom_img(B, 1 + 0.6 * k).filter(ImageFilter.GaussianBlur(10 * k))
                fl = 1 - abs(u - .5) * 2
                return Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.55 * fl ** 2)
            if kind == "spin":
                if u < .5:
                    k = ease(u * 2)
                    return zoom_img(A, 1 + k * 1.2, k * 90).filter(ImageFilter.GaussianBlur(12 * k))
                k = 1 - ease((u - .5) * 2)
                return zoom_img(B, 1 + k * 1.2, -k * 90).filter(ImageFilter.GaussianBlur(12 * k))
            if kind == "flash":
                im = A if u < .5 else B
                fl = 1 - abs(u - .5) * 2
                return Image.blend(im, Image.new("RGB", im.size, (255, 255, 255)), 0.9 * fl)
            if kind == "iris":
                r = ease(u) * math.hypot(W, H) / 2
                m = Image.new("L", (W, H), 0)
                ImageDraw.Draw(m).ellipse([W / 2 - r, H * .45 - r, W / 2 + r, H * .45 + r], fill=255)
                out = A.copy()
                out.paste(B, (0, 0), m)
                ImageDraw.Draw(out).ellipse([W / 2 - r, H * .45 - r, W / 2 + r, H * .45 + r], outline=(255, 255, 255), width=10)
                return out
    return render_scene(scene_at(T), T)


# ------------------------------------------------------------------ captions + handle (1x, screen)
CAPS = [  # start, end, text, key words
    (0.15, 2.0, "Golu ka Potty Time!", {"Potty", "Time!"}),
    (2.15, 4.35, "Uh-oh... potty aayi!", {"potty"}),
    (4.75, 8.7, "Jaldi jaldi bathroom!", {"bathroom!"}),
    (9.3, 12.75, "Hello, potty seat!", {"potty", "seat!"}),
    (13.4, 16.2, "Aaraam se baitho...", {"Aaraam"}),
    (16.35, 18.3, "Plop! Ho gaya", {"Plop!"}),
    (18.75, 21.35, "Tissue se saaf-safai", {"saaf-safai"}),
    (21.65, 24.75, "Flush karna mat bhoolo!", {"Flush"}),
    (25.3, 30.8, "Sabun se haath dhoyo, 20 second", {"Sabun", "20"}),
    (31.3, 32.6, "Shabaash, Golu!", {"Shabaash,"}),
]
CAP_CX, CAP_Y, CAP_MAXW = 482, 1205, 790
HANDLE = "@anshul_rathaur47"


def wrap(words, f, maxw, space):
    lines, cur, cw = [], [], 0
    for w in words:
        ww = f.getlength(w)
        if cur and cw + space + ww > maxw:
            lines.append(cur)
            cur, cw = [], 0
        cw += (space if cur else 0) + ww
        cur.append(w)
    if cur:
        lines.append(cur)
    return lines


def captions(im, T):
    d = ImageDraw.Draw(im, "RGBA")
    f = font("Poppins-Black", 66)
    for st, en, txt, keys in CAPS:
        if not (st <= T < en):
            continue
        words = txt.split()
        space = f.getlength(" ")
        lines = wrap(words, f, CAP_MAXW - 60, space)
        lh = 86
        widths = [sum(f.getlength(w) for w in ln) + space * (len(ln) - 1) for ln in lines]
        bw, bh = max(widths) + 70, lh * len(lines) + 40
        fade = min(seg(T, st, st + .15), seg(en, T, T + .2) if T > en - .2 else 1)
        fade = min(seg(T, st, st + .15), clamp((en - T) / .2))
        y0 = CAP_Y - bh / 2
        d.rounded_rectangle([CAP_CX - bw / 2, y0, CAP_CX + bw / 2, y0 + bh], 34,
                            fill=(18, 10, 40, int(170 * fade)), outline=(255, 255, 255, int(70 * fade)), width=3)
        idx = 0
        for li, ln in enumerate(lines):
            x = CAP_CX - widths[li] / 2
            y = y0 + 20 + li * lh + lh / 2
            for w in ln:
                wt = st + idx * 0.16
                a = seg(T, wt, wt + .14)
                if a > 0:
                    rise = (1 - eout(a)) * 22
                    key = w in keys
                    col = (255, 214, 64) if key else (255, 255, 255)
                    d.text((x, y + rise), w, font=f, fill=col + (int(255 * a * fade),), anchor="lm",
                           stroke_width=4, stroke_fill=(30, 15, 50, int(255 * a * fade)))
                x += f.getlength(w) + space
                idx += 1


def handle(im, T):
    d = ImageDraw.Draw(im, "RGBA")
    f = font("Poppins-SemiBold", 34)
    tw = f.getlength(HANDLE)
    d.rounded_rectangle([70, 285, 70 + tw + 44, 345], 30, fill=(18, 10, 40, 150), outline=(255, 255, 255, 80), width=2)
    d.text((92, 315), HANDLE, font=f, fill=(255, 255, 255, 235), anchor="lm")
    if T > 32.6:   # end card
        a = eout(seg(T, 32.6, 33.1))
        f2 = font("Poppins-Black", 52)
        f3 = font("Poppins-SemiBold", 34)
        y = CAP_Y - 5 + (1 - a) * 40
        w2 = max(f2.getlength(HANDLE), f3.getlength("Follow for more cute reels")) + 80
        d.rounded_rectangle([CAP_CX - w2 / 2, y - 70, CAP_CX + w2 / 2, y + 80], 36, fill=(18, 10, 40, int(185 * a)),
                            outline=(255, 214, 64, int(200 * a)), width=4)
        d.text((CAP_CX, y - 18), HANDLE, font=f2, fill=(255, 214, 64, int(255 * a)), anchor="mm")
        d.text((CAP_CX, y + 40), "Follow for more cute reels", font=f3, fill=(255, 255, 255, int(255 * a)), anchor="mm")


def final_frame(n):
    T = n / FPS
    im = frame(T).convert("RGB")
    captions(im, T)
    handle(im, T)
    if T > DUR - 0.7:   # dip to black at the very end
        im = Image.blend(im, Image.new("RGB", im.size, (0, 0, 0)), seg(T, DUR - 0.7, DUR))
    return im.tobytes()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", help="comma list of frame numbers to save as PNG")
    ap.add_argument("--out", default=os.path.join(HERE, "build", "video.mp4"))
    a = ap.parse_args()
    os.makedirs(os.path.join(HERE, "build", "frames"), exist_ok=True)
    if a.frames:
        for n in map(int, a.frames.split(",")):
            Image.frombytes("RGB", (W, H), final_frame(n)).save(os.path.join(HERE, "build", "frames", f"f{n:04d}.png"))
            print("frame", n)
        return
    N = int(DUR * FPS)
    mix = os.path.join(HERE, "build", "mix.wav")
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", mix, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-maxrate", "14M", "-bufsize", "28M",
           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000",
           "-movflags", "+faststart", "-shortest", a.out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for i, b in enumerate(pool.imap(final_frame, range(N), chunksize=4)):
            p.stdin.write(b)
            if i % 90 == 0:
                print(f"{i}/{N}", flush=True)
    p.stdin.close()
    p.wait()
    print("wrote", a.out)


if __name__ == "__main__":
    main()
