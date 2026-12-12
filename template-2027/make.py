#!/usr/bin/env python3
""""Year Loading" 2026 -> 2027 reel template. General: any photos or videos fit in, or none at all.

The trend (Nov-Dec 2026): "Lagta hai 2026 mein maine kuch khaas kiya hi nahi..." then one clip per month,
JAN..DEC on the beat, a 12-tile "2026 COMPLETED" grid and a 2026 -> 2027 digit-roll reveal with confetti.

  python3 make.py general.json            # template preview reel -> exports/
  python3 make.py general.json --stills   # contact sheet of key frames -> build/stills/sheet.jpg
  python3 make.py general.json --kit      # also the Instagram kit: clean slot clips, audio, cover -> kit/

Config (JSON):
  lines            three opener lines (word-by-word)       year_old / year_new   2026 / 2027
  handle, cta      end-card text                           music {src, start, bpm}
  opener, months   opener + 12 slots; each {"src": "photo.jpg|clip.mp4", "start": seconds} or
                   {"placeholder": true} for the made-in-code month scene (snow, heart, holi, ... fireworks)
  out              output path, {date} = today
Timing follows the beat: opener 4 beats, each month 2, grid 4, reveal 8 (120 bpm = 2 + 12 + 2 + 4 = 20 s).
"""
import bisect, datetime, json, math, os, random, subprocess, sys
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
B = os.path.join(HERE, 'build')
W, H, FPS = 1080, 1920, 30
SFX = os.path.expanduser('~/.claude/workspace/assets/sfx/generated')
GOLD, WHITE, INK = (255, 200, 61), (255, 255, 255), (10, 9, 8)
MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split()
IMG_EXT = ('.jpg', '.jpeg', '.png', '.webp')


def run(args):
    subprocess.run(['ffmpeg', '-y', '-hide_banner', '-v', 'error'] + args, check=True)


def clamp(v, a=0.0, b=1.0): return max(a, min(b, v))
def eout(p): p = clamp(p); return 1 - (1 - p) ** 3
def eio(p): p = clamp(p); return p * p * (3 - 2 * p)
def eback(p): p = clamp(p); c = 1.9; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2


# ---------------------------------------------------------------- text and drawing helpers
FONTS = dict(black='Poppins-Black.ttf', xbold='Poppins-ExtraBold.ttf', bold='Poppins-Bold.ttf',
             semi='Poppins-SemiBold.ttf', med='Poppins-Medium.ttf', mono='JetBrainsMono-VF.ttf')
_fonts, _texts = {}, {}


def font(k, size):
    if (k, size) not in _fonts:
        f = ImageFont.truetype(os.path.join(HERE, 'fonts', FONTS[k]), size)
        if k == 'mono': f.set_variation_by_name('ExtraBold')
        _fonts[k, size] = f
    return _fonts[k, size]


def text(s, k, size, fill=WHITE, shadow=0.6, glow=None, track=0):
    """One line of text as an RGBA image with a soft shadow (and glow). Returns (image, pad); the text's
    left edge / ascender line sit at (pad, pad). Cached."""
    key = (s, k, size, fill, shadow, glow, track)
    if key in _texts: return _texts[key]
    f = font(k, size)
    ws = [f.getlength(ch) for ch in s]
    tw = int(sum(ws) + track * (len(s) - 1)) if track else int(f.getlength(s))
    asc, desc = f.getmetrics(); pad = int(size * 0.4)
    dim = (tw + 2 * pad, asc + desc + 2 * pad)

    def layer(col):
        im = Image.new('RGBA', dim, (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        if track:
            x = pad
            for ch, w_ in zip(s, ws): d.text((x, pad), ch, font=f, fill=col); x += w_ + track
        else: d.text((pad, pad), s, font=f, fill=col)
        return im
    out = Image.new('RGBA', dim, (0, 0, 0, 0))
    if shadow:
        put(out, layer((0, 0, 0, int(255 * shadow))).filter(ImageFilter.GaussianBlur(max(2, size * 0.05))), 0, size * 0.03)
    if glow:
        g = layer(glow + (255,)).filter(ImageFilter.GaussianBlur(size * 0.13)); out.alpha_composite(g); out.alpha_composite(g)
    out.alpha_composite(layer(fill + (255,)))
    _texts[key] = (out, pad)
    return out, pad


def put(cv, im, x, y, a=1.0):
    """Alpha-composite im onto cv at (x, y), clipped to cv, at opacity a."""
    if a <= 0.004: return
    x, y = int(round(x)), int(round(y))
    l, t, r, b = max(0, x), max(0, y), min(cv.width, x + im.width), min(cv.height, y + im.height)
    if r <= l or b <= t: return
    im = im.crop((l - x, t - y, r - x, b - y))
    if a < 0.996:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * a)))
    cv.alpha_composite(im, (l, t))


def putc(cv, im, cx, cy, a=1.0, s=1.0, rot=0.0):
    """put() centred on (cx, cy), scaled by s and rotated by rot degrees."""
    if abs(s - 1) > 0.004: im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.BICUBIC)
    if abs(rot) > 0.05: im = im.rotate(rot, Image.BICUBIC, expand=True)
    put(cv, im, cx - im.width / 2, cy - im.height / 2, a)


def soft_disc(r, col, a=255):
    S = int(2 * r + 4); yy, xx = np.mgrid[0:S, 0:S]
    al = np.clip(1 - np.hypot(xx - S / 2, yy - S / 2) / r, 0, 1) ** 1.6 * a
    arr = np.zeros((S, S, 4), np.uint8); arr[..., :3] = col; arr[..., 3] = al.astype(np.uint8)
    return Image.fromarray(arr, 'RGBA')


def gradient(top, bot, glow=0.22, gy=1000):
    """Vertical gradient top -> bottom with a soft light behind the icon at (540, gy)."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    k = (yy / H)[..., None]
    a = np.array(top, np.float32) * (1 - k) + np.array(bot, np.float32) * k
    g = np.exp(-(((xx - W / 2) ** 2 + (yy - gy) ** 2) / 560 ** 2))[..., None] * glow
    a = a + (255 - a) * g
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def zoom(im, z):
    if abs(z - 1) < 1e-3: return im
    w, h = W / z, H / z; x0, y0 = (W - w) / 2, (H - h) / 2
    return im.transform((W, H), Image.Transform.EXTENT, (x0, y0, x0 + w, y0 + h), Image.Resampling.BILINEAR)


def rgb_split(a, d):
    a[:, :, 0] = np.roll(a[:, :, 0], d, 1); a[:, :, 2] = np.roll(a[:, :, 2], -d, 1)
    return a


def glitch(im, st, seed):
    if st <= 0.02: return im
    a = rgb_split(np.asarray(im).copy(), int(26 * st)); rnd = random.Random(seed)
    for _ in range(int(3 + 7 * st)):
        y = rnd.randrange(0, H - 20); h = rnd.randint(12, int(30 + 150 * st)); m = int(95 * st) + 1
        a[y:y + h] = np.roll(a[y:y + h], rnd.randint(-m, m), 1)
    return Image.fromarray(a)


def mblur(a, L, axis):
    """Directional motion blur of length L px."""
    if L < 3: return a
    k = int(clamp(L / 12, 3, 15)); acc = np.zeros(a.shape, np.float32)
    for o in np.linspace(-L / 2, L / 2, k): acc += np.roll(a, int(o), axis=axis)
    return (acc / k).astype(np.uint8)


def push(prev, new, o, axis):
    """New frame pushes in from the right (axis 1) or bottom (axis 0); o px of prev still showing."""
    a, b = np.asarray(prev), np.asarray(new); out = np.empty_like(b); n = W if axis else H
    if axis: out[:, :o] = a[:, n - o:]; out[:, o:] = b[:, :n - o]
    else: out[:o] = a[n - o:]; out[o:] = b[:n - o]
    return out


def vblur(im, amt):
    if amt < 0.15: return im
    k = int(2 + amt * 10)
    return im.resize((im.width, max(1, im.height // k)), Image.BILINEAR).resize(im.size, Image.BILINEAR)


# ---------------------------------------------------------------- month placeholder icons (flat, drawn at 2x)
def _dot(d, x, y, r, col): d.ellipse((x - r, y - r, x + r, y + r), fill=col)


def _star(d, x, y, r, col, n=5):
    d.polygon([(x + math.cos(-math.pi / 2 + i * math.pi / n) * (r if i % 2 == 0 else r * 0.45),
                y + math.sin(-math.pi / 2 + i * math.pi / n) * (r if i % 2 == 0 else r * 0.45)) for i in range(2 * n)], fill=col)


def _masked(lay, mask_img):
    lay.putalpha(ImageChops.multiply(lay.getchannel('A'), mask_img.getchannel('A'))); return lay


_icons = {}
FLAME = (425, -95)   # diya flame base, in icon design units


def icon(name, S=520):
    """Month icon as RGBA (S x S) with a soft drop shadow. Design units: 0 = centre, +-500 = edges."""
    if name in _icons: return _icons[name]
    Z = S * 2; c = Z / 2; u = Z / 1000
    im = Image.new('RGBA', (Z, Z), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    P = lambda x, y: (c + x * u, c + y * u)
    if name == 'snow':
        col = (242, 250, 255, 255); w = int(44 * u)
        for k in range(6):
            a = math.radians(k * 60 - 90); ca, sa = math.cos(a), math.sin(a)
            d.line([P(0, 0), P(ca * 400, sa * 400)], fill=col, width=w); _dot(d, *P(ca * 400, sa * 400), w / 2, col)
            for r_, ln in ((175, 135), (290, 100)):
                for sg in (-1, 1):
                    a2 = a + sg * math.radians(45); tx, ty = ca * r_ + math.cos(a2) * ln, sa * r_ + math.sin(a2) * ln
                    d.line([P(ca * r_, sa * r_), P(tx, ty)], fill=col, width=w); _dot(d, *P(tx, ty), w / 2, col)
        _dot(d, *P(0, 0), 72 * u, col)
    elif name == 'heart':
        pts = []
        for i in range(240):
            t = 2 * math.pi * i / 240
            x = 16 * math.sin(t) ** 3; y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
            pts.append(P(x * 27, -y * 27 + 40))
        d.polygon(pts, fill=(255, 58, 108, 255))
        hl = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(hl).ellipse((*P(-300, -250), *P(-150, -120)), fill=(255, 255, 255, 150))
        im.alpha_composite(_masked(hl.filter(ImageFilter.GaussianBlur(22 * u)), im))
    elif name == 'holi':
        rnd = random.Random(3)
        for (dx, dy, r), col in zip([(-175, -150, 185), (175, -125, 170), (-130, 165, 175), (185, 185, 150), (0, 10, 160)],
                                    [(255, 45, 150), (255, 210, 0), (40, 200, 90), (0, 170, 255), (255, 120, 0)]):
            x, y = P(dx, dy); rr = r * u; _dot(d, x, y, rr, col + (255,))
            for _ in range(16):
                a = rnd.uniform(0, 2 * math.pi); dist = rr * rnd.uniform(1.0, 1.5)
                _dot(d, x + math.cos(a) * dist, y + math.sin(a) * dist, rr * rnd.uniform(0.05, 0.17), col + (255,))
        im = im.filter(ImageFilter.GaussianBlur(3 * u)); d = ImageDraw.Draw(im)
    elif name == 'sun':
        for k in range(12):
            a = k * math.pi / 6
            d.polygon([P(math.cos(a - .12) * 262, math.sin(a - .12) * 262), P(math.cos(a) * 450, math.sin(a) * 450),
                       P(math.cos(a + .12) * 262, math.sin(a + .12) * 262)], fill=(255, 240, 160, 255))
        _dot(d, *P(0, 0), 238 * u, (255, 190, 25, 255)); _dot(d, *P(-24, -24), 196 * u, (255, 216, 70, 255))
    elif name == 'mango':
        lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(lay).ellipse((*P(-235, -300), *P(235, 330)), fill=(255, 180, 30, 255))
        bl = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(bl).ellipse((*P(-40, 20), *P(320, 400)), fill=(255, 80, 40, 230))
        lay.alpha_composite(_masked(bl.filter(ImageFilter.GaussianBlur(80 * u)), lay))
        hl = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(hl).ellipse((*P(-170, -210), *P(-60, -60)), fill=(255, 255, 230, 140))
        lay.alpha_composite(_masked(hl.filter(ImageFilter.GaussianBlur(28 * u)), lay))
        im.alpha_composite(lay.rotate(-28, Image.BICUBIC, center=P(0, 20)))
        lf = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(lf).ellipse((*P(60, -440), *P(330, -340)), fill=(56, 168, 72, 255))
        im.alpha_composite(lf.rotate(22, Image.BICUBIC, center=P(60, -360)))
        d.line([P(20, -275), P(70, -375)], fill=(110, 70, 30, 255), width=int(24 * u))
    elif name == 'plane':
        d.polygon([P(-380, 60), P(380, -300), P(-60, 140)], fill=(255, 255, 255, 255))
        d.polygon([P(-60, 140), P(380, -300), P(50, 340)], fill=(212, 232, 245, 255))
        d.polygon([P(-60, 140), P(50, 340), P(-10, 190)], fill=(160, 192, 215, 255))
        for i in range(5): _dot(d, *P(-300 - 40 * i, 210 + 62 * i), 15 * u, (255, 255, 255, 200))
    elif name == 'cloud':
        col = (234, 242, 252, 255)
        for x, y, r in ((-175, 40, 150), (0, -70, 215), (185, 30, 160), (-60, 95, 150), (95, 105, 140)): _dot(d, *P(x, y), r * u, col)
        d.rounded_rectangle((*P(-325, 40), *P(345, 240)), int(95 * u), fill=col)
    elif name == 'kite':
        top, rt, bot, lf = P(0, -440), P(290, -110), P(0, 250), P(-290, -110)
        mask = Image.new('L', im.size, 0); ImageDraw.Draw(mask).polygon([top, rt, bot, lf], fill=255)
        bands = Image.new('RGBA', im.size, (255, 255, 255, 255)); bd = ImageDraw.Draw(bands)
        bd.rectangle((0, 0, Z, P(0, -210)[1]), fill=(255, 153, 51, 255)); bd.rectangle((0, P(0, 20)[1], Z, Z), fill=(19, 136, 8, 255))
        bd.ellipse((*P(-55, -150), *P(55, -40)), outline=(0, 0, 128, 255), width=int(14 * u))
        im.paste(bands, (0, 0), mask)
        for a_, b_ in ((top, bot), (lf, rt)): d.line([a_, b_], fill=(70, 45, 30, 255), width=int(10 * u))
        tail = [P(math.sin(i / 3.2) * 45, 250 + i * 9) for i in range(28)]
        d.line(tail, fill=(255, 255, 255, 235), width=int(9 * u), joint='curve')
        for n_, i in enumerate((9, 18, 26)):
            x, y = tail[i]; col = (255, 153, 51, 255) if n_ % 2 == 0 else (19, 136, 8, 255)
            d.polygon([(x, y), (x - 34 * u, y - 20 * u), (x - 34 * u, y + 20 * u)], fill=col)
            d.polygon([(x, y), (x + 34 * u, y - 20 * u), (x + 34 * u, y + 20 * u)], fill=col)
    elif name == 'cup':
        body = (255, 246, 236, 255)
        d.ellipse((*P(110, -20), *P(360, 230)), outline=body, width=int(56 * u))
        d.rounded_rectangle((*P(-240, -120), *P(200, 330)), int(70 * u), fill=body)
        d.rectangle((*P(-240, 70), *P(200, 135)), fill=(214, 120, 70, 255))
        d.ellipse((*P(-240, -175), *P(200, -65)), fill=(248, 236, 222, 255))
        d.ellipse((*P(-208, -158), *P(168, -82)), fill=(112, 62, 30, 255))
        for k in (-120, -10, 100):
            d.line([P(k + 30 * math.sin(i / 2.6), -215 - i * 13) for i in range(18)], fill=(255, 255, 255, 190), width=int(24 * u), joint='curve')
    elif name == 'moon':
        m = Image.new('L', im.size, 0); md = ImageDraw.Draw(m)
        md.ellipse((*P(-370, -300), *P(230, 300)), fill=255); md.ellipse((*P(-215, -395), *P(335, 160)), fill=0)
        im.paste(Image.new('RGBA', im.size, (255, 214, 110, 255)), (0, 0), m)
        for x, y, r in ((250, -250, 72), (335, 95, 46), (140, 320, 38), (-330, -370, 32)): _star(d, *P(x, y), r * u, (255, 238, 175, 255))
    elif name == 'diya':
        clay = (205, 92, 34, 255)
        d.polygon([P(240, -45), P(430, -95), P(300, 40)], fill=clay)
        d.chord((*P(-330, -230), *P(330, 210)), 0, 180, fill=clay)
        d.ellipse((*P(-330, -50), *P(330, 30)), fill=(240, 150, 60, 255))
        d.ellipse((*P(-290, -35), *P(290, 15)), fill=(120, 50, 16, 255))
        for k in range(7): _dot(d, *P(-240 + k * 80, 100), 16 * u, (255, 205, 90, 255))
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); sh.putalpha(im.getchannel('A').point(lambda v: int(v * 0.32)))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); put(out, sh.filter(ImageFilter.GaussianBlur(26 * u)), 0, 34 * u)
    out.alpha_composite(im)
    _icons[name] = out.resize((S, S), Image.LANCZOS)
    return _icons[name]


# top colour, bottom colour, particle colour, icon, particles
THEMES = [((12, 38, 80), (92, 168, 222), (235, 248, 255), 'snow', 'snow'),
          ((72, 8, 36), (255, 96, 142), (255, 214, 226), 'heart', 'rise'),
          ((58, 18, 112), (255, 128, 64), None, 'holi', 'burst'),
          ((255, 128, 24), (255, 216, 96), (255, 250, 220), 'sun', 'rise'),
          ((34, 104, 52), (250, 182, 52), (255, 240, 170), 'mango', 'rise'),
          ((8, 84, 122), (118, 216, 232), WHITE, 'plane', 'wind'),
          ((22, 32, 56), (76, 104, 146), (196, 222, 255), 'cloud', 'rain'),
          ((255, 140, 50), (28, 132, 66), WHITE, 'kite', 'wind'),
          ((48, 28, 18), (186, 118, 70), (255, 236, 214), 'cup', 'rise'),
          ((22, 10, 58), (118, 58, 168), (255, 226, 150), 'moon', 'twinkle'),
          ((46, 6, 10), (164, 56, 18), (255, 204, 90), 'diya', 'twinkle'),
          ((6, 8, 36), (58, 18, 78), GOLD, None, 'twinkle')]
HOLI = [(255, 45, 150), (255, 210, 0), (40, 200, 90), (0, 170, 255), (255, 120, 0)]


class Scene:
    """Made-in-code placeholder for a slot: a month scene (idx 0-11) or the opener (idx -1, a calendar)."""
    def __init__(s, idx, dur, beat):
        s.idx, s.n, s.b = idx, max(1, int(round(dur * FPS))), beat
        rnd = random.Random(100 + idx)
        if idx < 0:
            s.bg = gradient((7, 9, 16), (26, 30, 46), 0.08, 1200)
            s.dust = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(10, 40), rnd.uniform(1.5, 3.5), rnd.randint(40, 110)) for _ in range(45)]
            beam = Image.new('RGBA', (W * 2, H), (0, 0, 0, 0))
            ImageDraw.Draw(beam).polygon([(900, 0), (1250, 0), (650, H), (300, H)], fill=(200, 215, 255, 34))
            s.beam = beam.filter(ImageFilter.GaussianBlur(60))
            return
        top, bot, s.acc, s.ic, s.pt = THEMES[idx]
        s.bg = gradient(top, bot)
        s.icon = icon(s.ic) if s.ic else None
        if s.pt == 'snow': s.parts = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(90, 240), rnd.uniform(3, 10), rnd.uniform(10, 40), rnd.uniform(0, 6), rnd.randint(140, 230)) for _ in range(80)]
        elif s.pt == 'rise': s.parts = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(60, 160), soft_disc(rnd.uniform(10, 46), s.acc, rnd.randint(60, 150))) for _ in range(30)]
        elif s.pt == 'burst': s.parts = [(rnd.uniform(0, 2 * math.pi), rnd.uniform(80, 300), rnd.uniform(200, 520), rnd.uniform(5, 14), rnd.choice(HOLI)) for _ in range(70)]
        elif s.pt == 'wind': s.parts = [(rnd.uniform(-300, W), rnd.uniform(0, H), rnd.uniform(400, 900), rnd.uniform(120, 280), rnd.randint(50, 110)) for _ in range(18)]
        elif s.pt == 'rain': s.parts = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(1500, 2100), rnd.uniform(50, 95), rnd.randint(100, 170)) for _ in range(120)]
        elif s.pt == 'twinkle': s.parts = [(rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(2, 6), rnd.uniform(0, 6)) for _ in range(80)]
        if idx == 11:
            s.bursts = [(540, 900, 0.0, GOLD, 24, 340), (280, 600, 0.22, (255, 90, 160), 18, 230),
                        (810, 680, 0.42, (90, 220, 255), 18, 250), (560, 1270, 0.62, WHITE, 16, 210)]
        s.glow = soft_disc(150, (255, 170, 60), 150)

    def frame(s, i):
        t = i / FPS
        ov = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
        if s.idx < 0: return s.opener(t, ov, d)
        if s.pt == 'snow':
            for x0, y0, v, r, amp, ph, a in s.parts:
                y = (y0 + v * t) % (H + 40) - 20; x = x0 + amp * math.sin(1.5 * t + ph); _dot(d, x, y, r, s.acc + (a,))
        elif s.pt == 'rise':
            for x0, y0, v, spr in s.parts: put(ov, spr, x0 - spr.width / 2, (y0 - v * t) % (H + 120) - 60)
        elif s.pt == 'burst':
            for a, r0, v, r, col in s.parts:
                rr = r0 + v * t; _dot(d, 540 + math.cos(a) * rr, 1000 + math.sin(a) * rr, r, col + (230,))
        elif s.pt == 'wind':
            for x0, y0, v, ln, a in s.parts:
                x = (x0 + v * t) % (W + 400) - 300; d.line([(x, y0), (x + ln, y0)], fill=(255, 255, 255, a), width=4)
        elif s.pt == 'rain':
            for x0, y0, v, ln, a in s.parts:
                y = (y0 + v * t) % (H + 100) - 50; x = x0 - 0.12 * (y - y0)
                d.line([(x, y), (x - 0.15 * ln, y + ln)], fill=s.acc + (a,), width=4)
        elif s.pt == 'twinkle':
            for x, y, r, ph in s.parts: _dot(d, x, y, r, s.acc + (int(130 + 110 * math.sin(7 * t + ph)),))
        if s.idx == 11: s.fireworks(t, ov)
        if s.icon:
            sc = (0.72 + 0.28 * eback((i + 1) / 9)) * (1 + (0.1 if s.ic == 'heart' else 0.04) * (1 - (t % s.b) / s.b) ** 3)
            cx, cy = 540, 1000 + 12 * math.sin(2 * math.pi * 0.9 * t)
            rot = {'snow': -28 * t, 'sun': -20 * t, 'kite': 8 * math.sin(2 * math.pi * 0.8 * t), 'diya': 0,
                   'plane': 4 * math.sin(2 * math.pi * t)}.get(s.ic, 3 * math.sin(math.pi * t))
            if s.ic == 'plane': cx, cy = cx - 30 + 70 * t, cy + 30 - 60 * t
            putc(ov, s.icon, cx, cy, clamp((i + 1) / 3), sc, rot)
            if s.ic == 'diya':
                s.flame(t, cx + FLAME[0] * 0.52 * sc, cy + FLAME[1] * 0.52 * sc, sc); s.flame_draw(ov)
        out = s.bg.convert('RGBA'); out.alpha_composite(ov)
        return out.convert('RGB')

    def flame(s, t, x, y, sc):
        h = (118 + 12 * math.sin(23 * t) + 8 * math.sin(37 * t)) * sc; w = 50 * sc
        s._fl = (x + 4 * math.sin(17 * t) * sc, y, h, w)

    def flame_draw(s, ov):
        x, y, h, w = s._fl
        put(ov, s.glow, x - s.glow.width / 2, y - h * 0.55 - s.glow.height / 2)
        d = ImageDraw.Draw(ov)
        for k, col in ((1.0, (255, 140, 26, 255)), (0.55, (255, 236, 150, 255))):
            pts = [(x + w * k * math.sin(a) * math.sin(a / 2) ** 1.5, y - h * k * 0.5 * (1 + math.cos(a)) * 0.98 - (1 - k) * 10)
                   for a in np.linspace(0, 2 * math.pi, 48)]
            d.polygon(pts, fill=col)

    def fireworks(s, t, ov):
        fw = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(fw); any_ = False
        for bx, by, t0, col, nr, R in s.bursts:
            tt = t - t0
            if tt < 0 or tt > 0.95: continue
            any_ = True; p = eout(tt / 0.6); a = int(255 * (1 - clamp((tt - 0.35) / 0.6)))
            for k in range(nr):
                an = 2 * math.pi * k / nr; ca, sa = math.cos(an), math.sin(an)
                d.line([(bx + ca * R * p * 0.55, by + sa * R * p * 0.55), (bx + ca * R * p, by + sa * R * p)], fill=col + (a,), width=7)
                _dot(d, bx + ca * R * p, by + sa * R * p, 7, col + (a,))
        if any_:
            ov.alpha_composite(fw.filter(ImageFilter.GaussianBlur(9))); ov.alpha_composite(fw)

    def opener(s, t, ov, d):
        put(ov, s.beam, -W * 0.6 + 140 * t, 0)
        for x0, y0, v, r, a in s.dust: _dot(d, x0 + 8 * math.sin(t + y0), (y0 - v * t) % H, r, (220, 226, 255, a))
        # a month calendar whose days get crossed off fast: the year flew by
        cw, ch, gx, gy = 128, 94, 92, 985
        for c, wd in enumerate('MTWTFSS'):
            im, pd = text(wd, 'bold', 34, (150, 160, 190), 0); put(ov, im, gx + c * cw + cw / 2 - im.width / 2, gy - 78 - pd, 0.6)
        per = (s.n / FPS) * 0.88 / 31
        for k in range(31):
            r, c = divmod(k + 2, 7); x, y = gx + c * cw + cw / 2, gy + r * ch + ch / 2
            im, pd = text(str(k + 1), 'med', 44, (200, 210, 232), 0); put(ov, im, x - im.width / 2, y - pd - 30, 0.42)
            if t >= 0.05 + k * per:
                d.line([(x - 30, y - 26), (x + 30, y + 26)], fill=(235, 72, 72, 230), width=7)
                d.line([(x + 30, y - 26), (x - 30, y + 26)], fill=(235, 72, 72, 230), width=7)
        out = s.bg.convert('RGBA'); out.alpha_composite(ov)
        return out.convert('RGB')


class Clip:
    """Frames of one slot from the user's video (decoded by ffmpeg) or photo (slow Ken Burns move)."""
    def __init__(s, spec, dur, grade='', dim=False, seed=0):
        p = os.path.expanduser(spec['src']); s.path = p if os.path.isabs(p) else os.path.join(HERE, p)
        s.start, s.n, s.grade = float(spec.get('start', 0)), max(1, int(round(dur * FPS))), grade
        s.p, s.i, s.last = None, 0, None
        s.photo = s.path.lower().endswith(IMG_EXT)
        if s.photo:
            im = ImageOps.exif_transpose(Image.open(s.path)).convert('RGB')
            if dim: im = ImageEnhance.Brightness(ImageEnhance.Color(im).enhance(0.35)).enhance(0.8)
            k = max(W * 1.14 / im.width, H * 1.14 / im.height)
            s.big = im.resize((int(im.width * k + 1), int(im.height * k + 1)), Image.LANCZOS)
            s.dir = random.Random(seed).choice([-1, 1])

    def frame(s, i):
        i = min(i, s.n - 1)
        if s.photo:
            p = i / max(1, s.n - 1); bw, bh = s.big.size
            w, h = W * 1.14 / (1.12 - 0.12 * p), H * 1.14 / (1.12 - 0.12 * p)
            cx, cy = bw / 2 + s.dir * 0.03 * W * (p - 0.5), bh / 2
            return s.big.transform((W, H), Image.Transform.EXTENT, (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2), Image.Resampling.BILINEAR)
        if s.p is None or i < s.i or i > s.i + 20: s.open(i)
        while True:
            buf = s.p.stdout.read(W * H * 3)
            if len(buf) == W * H * 3: s.last = Image.frombytes('RGB', (W, H), buf)
            elif s.last is None: s.last = Image.new('RGB', (W, H), INK)
            s.i += 1
            if s.i > i: return s.last

    def open(s, i):
        s.close()
        vf = f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1' + (',' + s.grade if s.grade else '')
        s.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{s.start + i / FPS:.3f}', '-i', s.path, '-vf', vf,
                                '-frames:v', str(s.n - i), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
        s.i = i

    def close(s):
        if s.p: s.p.stdout.close(); s.p.kill(); s.p.wait(); s.p = None


# ---------------------------------------------------------------- the reel
class TL:
    def __init__(s, bpm):
        s.b = 60 / bpm
        s.open, s.mon, s.grid, s.rev = 4 * s.b, 2 * s.b, 4 * s.b, 8 * s.b
        s.starts = [0] + [s.open + m * s.mon for m in range(12)] + [s.open + 12 * s.mon, s.open + 12 * s.mon + s.grid]
        s.total = s.starts[-1] + s.rev
        s.F = [int(round(x * FPS)) for x in s.starts + [s.total]]   # frame where each slot starts (+ end)

    def slots(s):
        names = ['00_opener'] + [f'{m + 1:02d}_{n.lower()}' for m, n in enumerate(MONTHS)] + ['13_grid-done', '14_new-year']
        return [(nm, s.starts[k], (s.starts + [s.total])[k + 1] - s.starts[k]) for k, nm in enumerate(names)]


CUTS = ['punch', 'whip', 'glitch', 'swipe', 'flash', 'zoomblur']
_G = {}


def globals_():
    if _G: return _G
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.hypot((xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2)) / 1.414
    for k, st in (('soft', 0.38), ('hard', 0.7)):
        _G[k] = (1 - st * np.clip((r - 0.28) / 0.72, 0, 1) ** 1.8)[..., None].astype(np.float32)
    rng = np.random.default_rng(1)
    _G['grain'] = [rng.normal(0, 4.5, (H, W, 1)).astype(np.int16) for _ in range(4)]
    cy, cx = 860, W / 2
    g = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / 820 ** 2))[..., None]
    _G['revbg'] = Image.fromarray((np.array((5, 5, 8), np.float32) * (1 - g) + np.array((64, 44, 14), np.float32) * g).astype(np.uint8))
    _G['dot'] = soft_disc(26, GOLD, 230)
    return _G


def vig(im, k): return Image.fromarray((np.asarray(im, np.float32) * globals_()[k]).astype(np.uint8))


class Reel:
    def __init__(s, cfg, clean=False):
        s.cfg, s.clean, s.tl = cfg, clean, TL(cfg['music'].get('bpm', 120))
        s.y0, s.y1, s.G = cfg['year_old'], cfg['year_new'], globals_()
        tl = s.tl

        def src(spec, dur, idx):
            if spec.get('placeholder'): return Scene(idx, dur, tl.b)
            if idx < 0: return Clip(spec, dur, 'eq=saturation=0.35:brightness=-0.07', dim=True)
            return Clip(spec, dur, 'eq=contrast=1.05:saturation=1.12', seed=idx)
        s.opener = src(cfg['opener'], tl.open, -1)
        s.months = [src(m, tl.mon, i) for i, m in enumerate(cfg['months'])]
        s.kinds = ['drop'] + [CUTS[i % len(CUTS)] for i in range(11)]
        s.last, s.tiles, s.tile_img = {}, {}, {}
        s.words = s.layout_words()
        rnd = random.Random(7)
        pal = [GOLD, WHITE, (255, 90, 140), (80, 200, 255), (255, 150, 40), (180, 120, 255)]
        s.conf = [(540 + rnd.uniform(-50, 50), 850, rnd.uniform(-1300, 1300), rnd.uniform(-2400, -700), rnd.uniform(300, 460),
                   rnd.uniform(12, 20), rnd.uniform(22, 38), rnd.uniform(0, 6), rnd.uniform(-10, 10), rnd.uniform(0, 6), rnd.choice(pal))
                  for _ in range(130)]
        s.conf += [(rnd.uniform(0, W), -40 - rnd.uniform(0, 1500), 0, 0, rnd.uniform(300, 440), rnd.uniform(12, 20),
                    rnd.uniform(22, 38), rnd.uniform(0, 6), rnd.uniform(-8, 8), rnd.uniform(0, 6), rnd.choice(pal)) for _ in range(80)]
        s.bokeh = [(rnd.uniform(0, W), rnd.uniform(0, H + 200), rnd.uniform(25, 80), soft_disc(rnd.uniform(14, 55), (255, 190, 90), rnd.randint(40, 110)),
                    rnd.uniform(0, 6)) for _ in range(26)]

    def close(s):
        for c in [s.opener] + s.months:
            if isinstance(c, Clip): c.close()

    # ---- per-frame
    def frame(s, f):
        F = s.tl.F
        if f < F[1]: im, fl = s.f_opener(f)
        elif f < F[13]: m = bisect.bisect_right(F, f) - 2; im, fl = s.f_month(m, f - F[m + 1], F[m + 2] - F[m + 1])
        elif f < F[14]: im, fl = s.f_grid(f - F[13], F[14] - F[13])
        else: im, fl = s.f_reveal(f - F[14])
        a = np.asarray(im, np.int16)
        if fl > 0.003: a = a + ((255 - a) * fl).astype(np.int16)
        return np.clip(a + s.G['grain'][f % 4], 0, 255).astype(np.uint8)

    def layout_words(s):
        lines = s.cfg['lines']; f = font('xbold', 84)
        size = int(min(84, 84 * 920 / max(f.getlength(ln) for ln in lines)))
        f = font('xbold', size); sp = f.getlength(' '); nw = sum(len(ln.split()) for ln in lines)
        out, k, y = [], 0, 540
        for ln in lines:
            ws = ln.split(); x = W / 2 - f.getlength(ln) / 2
            for w in ws:
                im, pd = text(w, 'xbold', size, GOLD if str(s.y0) in w else WHITE, 0.75)
                out.append((im, pd, x, y, 0.08 + k * s.tl.open * 0.66 / max(1, nw - 1))); x += f.getlength(w) + sp; k += 1
            y += int(size * 1.2)
        return out

    def handle(s, ov, a=0.85):
        im, pd = text(s.cfg['handle'], 'semi', 34, WHITE, 0.95); put(ov, im, W / 2 - im.width / 2, 1478 - pd, a)

    def hud(s, ov, prog, label, y=236, x0=72, x1=W - 72, a=1.0):
        d = ImageDraw.Draw(ov)
        d.rounded_rectangle((x0, y, x1, y + 14), 7, fill=(255, 255, 255, int(85 * a)))
        xf = x0 + (x1 - x0) * clamp(prog)
        if xf > x0 + 14: d.rounded_rectangle((x0, y, xf, y + 14), 7, fill=GOLD + (int(255 * a),))
        put(ov, s.G['dot'], xf - s.G['dot'].width / 2, y + 7 - s.G['dot'].height / 2, a)
        im, pd = text(label, 'bold', 34, WHITE, 0.75, track=3); put(ov, im, x0 - pd, y - 66 - pd, a)
        im, pd = text(f'{int(round(clamp(prog) * 100))}%', 'mono', 38, GOLD, 0.75); put(ov, im, x1 - im.width + pd, y - 70 - pd, a)

    def comp(s, im, ov):
        im = im.convert('RGBA'); im.alpha_composite(ov); return im.convert('RGB')

    def prev(s, m):
        key = 'open' if m == 0 else m - 1
        if key not in s.last:
            src = s.opener if m == 0 else s.months[m - 1]; s.last[key] = src.frame(src.n - 1)
        return s.last[key]

    def f_opener(s, j):
        n = s.tl.F[1]; t = j / FPS
        im = zoom(s.opener.frame(j), 1 + 0.05 * j / n + 0.12 * clamp((j - (n - 10)) / 10) ** 2)
        if j == n - 1: s.last['open'] = im
        im = vig(im, 'hard'); ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if not s.clean:
            for wim, pd, x, y, t0 in s.words:
                p = (t - t0) / 0.13
                if p > 0: put(ov, wim, x - pd, y - pd + 26 * (1 - eout(p)), eout(p))
        s.handle(ov, 0.7)
        return s.comp(im, ov), 0.0

    def f_month(s, m, j, n):
        im = zoom(s.months[m].frame(j), 1 + 0.035 * j / n)
        im, fl = s.cut(im, s.kinds[m], j, m)
        if j == n // 2: s.tiles[m] = im
        if j == n - 1: s.last[m] = im
        im = vig(im, 'soft'); ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if not s.clean:
            s.hud(ov, (m + (j + 1) / n) / 12, f'{s.y0} LOADING...')
            lab, pd = text(MONTHS[m], 'black', 250, WHITE, 0.55)
            putc(ov, lab, 72 - pd + lab.width / 2, 250 - pd + lab.height / 2, clamp((j + 1) / 3), 1.32 - 0.32 * eout((j + 1) / 5))
            lab = f'{m + 1:02d} / 12'; a = clamp((j - 1) / 3)   # dark chip keeps the gold counter readable on light months
            ImageDraw.Draw(ov).rounded_rectangle((64, 566, 96 + font('bold', 52).getlength(lab), 630), 32, fill=(0, 0, 0, int(105 * a)))
            cnt, pd = text(lab, 'bold', 52, GOLD, 0.7); put(ov, cnt, 80 - pd, 560 - pd, a)
        s.handle(ov)
        return s.comp(im, ov), fl

    def cut(s, im, kind, j, m):
        fl = 0.0
        if kind == 'drop':
            if j < 8: im = zoom(im, 1 + 0.24 * (1 - eout((j + 1) / 8)))
            if j < 3: im = Image.fromarray(rgb_split(np.asarray(im).copy(), int(28 * (1 - j / 3))))
            fl = 0.95 * (1 - clamp(j / 7)) ** 1.5
        elif kind == 'punch':
            if j < 6: im = zoom(im, 1 + 0.16 * (1 - eout((j + 1) / 6)))
            fl = 0.3 * (1 - clamp(j / 3))
        elif kind in ('whip', 'swipe') and j < 5:
            ax = 1 if kind == 'whip' else 0; size = W if ax else H
            o, o0 = int(size * (1 - eout((j + 1) / 5))), int(size * (1 - eout(j / 5)))
            im = Image.fromarray(mblur(push(s.prev(m), im, o, ax), (o0 - o) * 0.5, ax))
        elif kind == 'glitch' and j < 4:
            im = glitch(im, 0.9 * (1 - j / 4), m * 31 + j)
        elif kind == 'flash':
            if j < 6: im = zoom(im, 1 + 0.06 * (1 - eout((j + 1) / 6)))
            fl = 0.9 * (1 - clamp(j / 6)) ** 1.5
        elif kind == 'zoomblur' and j < 5:
            st = 0.09 * (1 - j / 5); acc = np.zeros((H, W, 3), np.float32)
            for k in range(5): acc += np.asarray(zoom(im, 1 + st * k / 4), np.float32)
            im = Image.fromarray((acc / 5).astype(np.uint8))
        return im, fl

    def tile(s, k):
        if k not in s.tile_img:
            src = s.tiles.get(k) or s.months[k].frame(s.months[k].n // 2)
            t = src.crop((0, 241, W, 1679)).resize((356, 474), Image.LANCZOS).convert('RGBA')
            if not s.clean:
                im, pd = text(MONTHS[k], 'black', 44, WHITE, 0.8); put(t, im, 18 - pd, 474 - 74 - pd)
            s.tile_img[k] = t
        return s.tile_img[k]

    def f_grid(s, j, n):
        b = s.tl.b; cv = Image.new('RGBA', (W, H), INK + (255,))
        for k in range(12):
            p = (j - k * b / 6 * FPS) / 6
            if p > 0: putc(cv, s.tile(k), (k % 3) * 362 + 178, (k // 3) * 482 + 237, clamp(p * 2), 0.55 + 0.45 * eback(p))
        jp = int(round(2 * b * FPS))
        if not s.clean:
            ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
            if j >= jp:
                p = (j - jp + 1) / 5
                ov.paste((0, 0, 0, int(120 * clamp(p))), (0, 0, W, H))
                pill = s.pill(); putc(ov, pill, W / 2, 960, clamp(p * 2), 1.45 - 0.45 * eout(p))
            cv.alpha_composite(ov)
        s.handle(cv)
        im, fl = cv.convert('RGB'), 0.0
        ex = 7
        if j >= n - ex:
            p = (j - (n - ex) + 1) / ex; im = zoom(im, 1 + 0.7 * eio(p) ** 2); fl = 0.9 * p ** 1.5
        return im, fl

    def pill(s):
        if 'pill' not in s.tile_img:
            im, pd = text(f'{s.y0} COMPLETED', 'black', 66, INK, 0)
            w, h = im.width - 2 * pd + 90, 128
            p = Image.new('RGBA', (w + 60, h + 60), (0, 0, 0, 0)); d = ImageDraw.Draw(p)
            d.rounded_rectangle((30, 30, 30 + w, 30 + h), 64, fill=GOLD + (255,))
            sh = Image.new('RGBA', p.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((30, 40, 30 + w, 40 + h), 64, fill=(0, 0, 0, 150))
            out = sh.filter(ImageFilter.GaussianBlur(14)); out.alpha_composite(p)
            put(out, im, 30 + 45 - pd, 30 + h / 2 - pd - 0.7 * 66 * 0.5 - 0.35 * 66 + 2)
            s.tile_img['pill'] = out
        return s.tile_img['pill']

    def f_reveal(s, j):
        b = s.tl.b; t = j / FPS; ub = t / b
        cv = s.G['revbg'].convert('RGBA'); ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        for x, y0, v, spr, ph in s.bokeh:
            put(ov, spr, x - spr.width / 2, (y0 - v * t) % (H + 200) - 100, 0.6 + 0.4 * math.sin(3 * t + ph))
        after = ub >= 2
        if after: s.confetti(ov, t - 2 * b)
        s.digits(ov, ub)
        if not s.clean:
            lab = 'HELLO' if after else 'BYE BYE'
            im, pd = text(lab, 'bold', 56, GOLD if after else WHITE, 0.5, track=18)
            sc = 1.3 - 0.3 * eout((ub - 2) * b * FPS / 5) if after else 1
            putc(ov, im, W / 2, 660, 1, sc)
            if ub >= 2.6:
                a = clamp((ub - 2.6) * b * FPS / 6); p = eio((ub - 2.8) / 2.0)
                s.hud(ov, p, f'{s.y1} LOADING', y=1110, x0=170, x1=W - 170, a=a)
            if ub >= 5:
                im, pd = text('READY?', 'black', 140, WHITE, 0.6)
                p = (ub - 5) * b * FPS / 5; putc(ov, im, W / 2, 1270, clamp(p * 2), 1.4 - 0.4 * eout(p))
            if ub >= 6:
                p = (ub - 6) * b * FPS / 7
                im, pd = text(s.cfg['cta'], 'bold', 46, WHITE, 0.7); put(ov, im, W / 2 - im.width / 2, 1390 - pd + 20 * (1 - eout(p)), eout(p))
                im, pd = text(f"Template by {s.cfg['handle']}", 'semi', 38, GOLD, 0.7); put(ov, im, W / 2 - im.width / 2, 1456 - pd + 20 * (1 - eout(p)), eout(p))
            else: s.handle(ov)
        else: s.handle(ov)
        cv.alpha_composite(ov); im = cv.convert('RGB')
        st = 0.5 if ub < 0.25 else 0.6 if 1.0 <= ub < 1.12 else (0.4 + 0.6 * (ub - 1.5) / 0.45) if 1.5 <= ub < 1.95 else 0
        if st: im = glitch(im, st, 999 + j)
        fl = 0.9 * (1 - clamp(j / 5)) ** 1.5
        if after: fl = max(fl, 0.85 * (1 - clamp((ub - 2) * b * FPS / 7)) ** 1.5)
        return im, fl

    def digits(s, ov, ub):
        a_, b_ = str(s.y0), str(s.y1); pre = os.path.commonprefix([a_, b_]); sa, sb = a_[len(pre):], b_[len(pre):]
        size, f = 300, font('black', 300); after = ub >= 2
        col, glow = (GOLD, (255, 160, 30)) if after else (WHITE, None)
        wpre, wsuf = f.getlength(pre), max(f.getlength(sa), f.getlength(sb))
        x0, ytop = W / 2 - (wpre + wsuf) / 2, 640
        sc = 1 + (0.015 * math.sin((ub - 2) * math.pi) if after else 0)
        if pre:
            im, pd = text(pre, 'black', size, col, 0.5, glow); put(ov, im, x0 - pd, ytop - pd)
        old, pd = text(sa, 'black', size, WHITE, 0.5); new, _ = text(sb, 'black', size, GOLD, 0.5, (255, 160, 30))
        box = Image.new('RGBA', (int(wsuf + 2 * pd), old.height), (0, 0, 0, 0)); roll = int(size * 1.15)
        cx = lambda im: (box.width - im.width) / 2
        if ub < 1.75: put(box, old, cx(old), 0)
        elif ub < 2.0:
            p = (ub - 1.75) / 0.25; put(box, vblur(old, p), cx(old), roll * p ** 2, 1 - 0.6 * p)
        else:
            p = (ub - 2.0) / 0.35; put(box, vblur(new, 1 - clamp(p)) if p < 1 else new, cx(new), -roll * (1 - eback(p)), clamp(p * 3))
        put(ov, box, x0 + wpre - pd, ytop - pd)

    def confetti(s, ov, tc):
        d = ImageDraw.Draw(ov)
        for x0, y0, vx, vy, vt, w, h, r0, vr, fp, col in s.conf:
            if tc < 0: return
            e = 1 - math.exp(-2.4 * tc)
            x = x0 + vx / 2.4 * e + 24 * math.sin(3 * tc + fp); y = y0 + (vy - vt) / 2.4 * e + vt * tc
            if y > H + 40 or y < -60: continue
            an = r0 + vr * tc; hh = h * abs(math.cos(4 * tc + fp)) + 3; ca, sa = math.cos(an), math.sin(an)
            d.polygon([(x + ca * dx - sa * dy, y + sa * dx + ca * dy) for dx, dy in ((-w / 2, -hh / 2), (w / 2, -hh / 2), (w / 2, hh / 2), (-w / 2, hh / 2))], fill=col + (255,))


# ---------------------------------------------------------------- render, audio, kit
def render(reel, path):
    enc = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-maxrate', '14M', '-bufsize', '28M',
                            '-pix_fmt', 'yuv420p', path], stdin=subprocess.PIPE)
    n = reel.tl.F[-1]
    for f in range(n):
        enc.stdin.write(reel.frame(f).tobytes())
        if f % 60 == 0: print(f'  {os.path.basename(path)}: frame {f}/{n}', flush=True)
    enc.stdin.close(); enc.wait(); reel.close()


def mix(cfg, tl, kinds, wav):
    mu = cfg['music']; T, b, o = tl.total, tl.b, tl.open
    sfx = [('riser', o - 1.7, 0.45, 0.8), ('boom-hit', o - 0.02, 0.75, 0)]
    snd = {'punch': ('whoosh-fast', -0.08, 0.4), 'whip': ('whip-pan', -0.1, 0.45), 'glitch': ('glitch', 0, 0.28),
           'swipe': ('whoosh-soft', -0.2, 0.4), 'flash': ('camera-shutter', 0, 0.5), 'zoomblur': ('swoosh-reverse', -0.55, 0.35)}
    for m in range(1, 12):
        nm, off, vol = snd[kinds[m]]; sfx.append((nm, tl.starts[1 + m] + off, vol, 0))
    g, r = tl.starts[13], tl.starts[14]
    sfx += [('whoosh-deep', g - 0.1, 0.35, 0)] + [('pop' if k % 2 == 0 else 'click', g + k * b / 6, 0.22, 0) for k in range(12)]
    sfx += [('punch-hit', g + 2 * b, 0.5, 0), ('whoosh-fast', r - 0.12, 0.4, 0), ('glitch', r, 0.3, 0), ('glitch', r + b, 0.25, 0),
            ('glitch', r + 1.5 * b, 0.4, 0), ('boom-hit', r + 2 * b, 0.85, 0), ('sparkle', r + 2 * b, 0.45, 0),
            ('ding', r + 5 * b, 0.4, 0), ('sparkle', r + 6 * b, 0.3, 0)]
    ins = ['-i', os.path.expanduser(mu['src'])]
    for nm, *_ in sfx: ins += ['-i', f'{SFX}/{nm}.wav']
    fc = (f"[0:a]atrim=start={mu.get('start', 0)}:duration={T},asetpts=PTS-STARTPTS,lowpass=f=450:enable='lt(t,{o})',"
          f"volume='if(lt(t,{o}),0.5,0.62)':eval=frame,afade=t=out:st={T - 1.2}:d=1.2[m];")
    for k, (nm, at, vol, trim) in enumerate(sfx):
        ms = int(max(0, at) * 1000)
        fc += f"[{k + 1}:a]atrim=start={trim},asetpts=PTS-STARTPTS,volume={vol},adelay={ms}|{ms}[s{k}];"
    fc += '[m]' + ''.join(f'[s{k}]' for k in range(len(sfx))) + f"amix=inputs={len(sfx) + 1}:normalize=0,atrim=0:{T},aresample=48000[a]"
    run(ins + ['-filter_complex', fc, '-map', '[a]', '-c:a', 'pcm_s16le', wav])


def mux(vid, wav, out):
    # loudness: measure, lift to -14 LUFS (Instagram / YouTube level); the limiter keeps hits under -1.5 dBTP
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', wav, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    gain = -14 - float(json.loads(r[r.rindex('{'):r.rindex('}') + 1])['input_i'])
    run(['-i', vid, '-i', wav, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.72:attack=2:release=80:level=disabled,aresample=48000',
         '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out])


def kit(cfg, preview):
    kd = os.path.join(HERE, 'kit'); cd = os.path.join(kd, 'clips'); os.makedirs(cd, exist_ok=True)
    clean = os.path.join(B, 'clean.mp4'); reel = Reel(cfg, clean=True); render(reel, clean); tl = reel.tl
    for nm, st, du in tl.slots():
        run(['-ss', f'{st:.3f}', '-i', clean, '-t', f'{du:.3f}', '-an', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
             '-r', str(FPS), '-movflags', '+faststart', os.path.join(cd, f'{nm}.mp4')])
    run(['-i', preview, '-vn', '-c:a', 'copy', os.path.join(kd, f"audio-{cfg['music'].get('bpm', 120)}bpm.m4a")])
    run(['-ss', f'{tl.starts[14] + 5.6 * tl.b:.2f}', '-i', preview, '-frames:v', '1', '-q:v', '2', os.path.join(kd, 'cover.jpg')])
    print('kit ->', kd)


def stills(cfg, clean=False):
    reel = Reel(cfg, clean); tl = reel.tl; sd = os.path.join(B, 'stills'); os.makedirs(sd, exist_ok=True)
    ts = [float(x) for x in os.environ['TS'].split(',')] if os.environ.get('TS') else [1.3, 2.05, 2.6, 3.03, 4.04, 5.1, 6.03, 6.6, 8.5, 9.5, 11.5, 13.5, 14.5, 15.4, 16.3, 17.13, 18.0, 18.8, 19.6]
    ims = []
    for t in ts:
        f = min(int(round(t * FPS)), tl.F[-1] - 1)
        im = Image.fromarray(reel.frame(f)); im.save(os.path.join(sd, f'{t:05.2f}.jpg'), quality=90)
        ims.append(im.resize((270, 480)))
    reel.close()
    cols = 10; sheet = Image.new('RGB', (cols * 274, ((len(ims) + cols - 1) // cols) * 484), (40, 40, 40))
    for k, im in enumerate(ims): sheet.paste(im, ((k % cols) * 274 + 2, (k // cols) * 484 + 2))
    sheet.save(os.path.join(sd, 'sheet.jpg'), quality=88); print('stills ->', os.path.join(sd, 'sheet.jpg'))


if __name__ == '__main__':
    args = sys.argv[1:]
    cfg = json.load(open(next(a for a in args if a.endswith('.json'))))
    os.makedirs(B, exist_ok=True)
    if '--stills' in args: stills(cfg, '--clean' in args); sys.exit()
    out = os.path.join(HERE, cfg['out'].replace('{date}', str(datetime.date.today())))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    reel = Reel(cfg); vid = os.path.join(B, 'video.mp4'); render(reel, vid)
    wav = os.path.join(B, 'mix.wav'); mix(cfg, reel.tl, reel.kinds, wav); mux(vid, wav, out)
    print('done ->', out)
    if '--kit' in args: kit(cfg, out)
