#!/usr/bin/env python3
"""Generate Studio47 launcher icons (adaptive + legacy) and dark splash screens.

Violet -> pink diagonal gradient, white play triangle and a bold "47".
Run: python3 -I scripts/make-icons.py  (from apps/android). Needs Pillow only.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'android', 'app', 'src', 'main', 'res')
VIOLET = (124, 58, 237)
PINK = (236, 72, 153)
DARK = (11, 6, 20)
DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
FONT_CANDIDATES = [
    '/usr/share/fonts/truetype/noto/NotoSans-Black.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
]


def font(px):
    for f in FONT_CANDIDATES:
        if os.path.exists(f):
            return ImageFont.truetype(f, px)
    return ImageFont.load_default()


def gradient(size):
    w, h = size
    g = Image.new('RGB', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            t = (x / max(1, w - 1) * 0.55 + y / max(1, h - 1) * 0.45)
            px[x, y] = tuple(int(VIOLET[i] + (PINK[i] - VIOLET[i]) * t) for i in range(3))
    return g


def glyph(size, scale=1.0):
    """White play triangle + '47' on transparent, drawn at 4x then downsampled."""
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = S / 2
    r = S * 0.22 * scale
    # play triangle, slightly left/up of centre, rounded by blur+threshold
    tri = [(c - r * 0.80, c - r * 1.05), (c - r * 0.80, c + r * 0.55), (c + r * 0.70, c - r * 0.25)]
    d.polygon(tri, fill=(255, 255, 255, 255))
    f = font(int(S * 0.17 * scale))
    text = '47'
    bb = d.textbbox((0, 0), text, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    tx = c + r * 0.15 - bw(bb) / 2 + r * 0.25
    ty = c + r * 0.30
    # soft shadow for contrast on the pink corner
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((tx - bb[0] + S * 0.006, ty - bb[1] + S * 0.008), text, font=f, fill=(40, 0, 60, 110))
    sh = sh.filter(ImageFilter.GaussianBlur(S * 0.01))
    im = Image.alpha_composite(sh, im)
    ImageDraw.Draw(im).text((tx - bb[0], ty - bb[1]), text, font=f, fill=(255, 255, 255, 255))
    return im.resize((size, size), Image.LANCZOS)


def bw(bb):
    return bb[2] - bb[0]


def save(im, *parts):
    p = os.path.join(RES, *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)
    return p


def main():
    out = []
    for name, k in DENS.items():
        fg = int(108 * k)
        # adaptive layers (108dp, content inside the 66dp safe zone)
        out.append(save(glyph(fg, 0.95), f'mipmap-{name}', 'ic_launcher_foreground.png'))
        out.append(save(gradient((fg, fg)), f'mipmap-{name}', 'ic_launcher_background.png'))
        # legacy (pre-26 launchers / some OEM launchers): full composite 48dp
        lg = int(48 * k)
        S = lg * 4
        base = gradient((S, S)).convert('RGBA')
        g = glyph(S, 1.35)
        comp = Image.alpha_composite(base, g)
        mask = Image.new('L', (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
        sq = Image.new('RGBA', (S, S), (0, 0, 0, 0)); sq.paste(comp, (0, 0), mask)
        out.append(save(sq.resize((lg, lg), Image.LANCZOS), f'mipmap-{name}', 'ic_launcher.png'))
        rmask = Image.new('L', (S, S), 0)
        ImageDraw.Draw(rmask).ellipse([0, 0, S - 1, S - 1], fill=255)
        rd = Image.new('RGBA', (S, S), (0, 0, 0, 0)); rd.paste(comp, (0, 0), rmask)
        out.append(save(rd.resize((lg, lg), Image.LANCZOS), f'mipmap-{name}', 'ic_launcher_round.png'))
    # splash: dark background, small rounded logo in the middle
    splash_sizes = {
        'drawable': (480, 320),
        'drawable-land-mdpi': (480, 320), 'drawable-land-hdpi': (800, 480), 'drawable-land-xhdpi': (1280, 720),
        'drawable-land-xxhdpi': (1600, 960), 'drawable-land-xxxhdpi': (1920, 1280),
        'drawable-port-mdpi': (320, 480), 'drawable-port-hdpi': (480, 800), 'drawable-port-xhdpi': (720, 1280),
        'drawable-port-xxhdpi': (960, 1600), 'drawable-port-xxxhdpi': (1280, 1920),
    }
    logo_master = Image.open(os.path.join(RES, 'mipmap-xxxhdpi', 'ic_launcher.png')).convert('RGBA')
    for folder, (w, h) in splash_sizes.items():
        im = Image.new('RGBA', (w, h), DARK + (255,))
        L = int(min(w, h) * 0.28)
        logo = logo_master.resize((L, L), Image.LANCZOS)
        im.alpha_composite(logo, ((w - L) // 2, (h - L) // 2))
        out.append(save(im.convert('RGB'), folder, 'splash.png'))
    print(f'wrote {len(out)} files')


if __name__ == '__main__':
    sys.exit(main())
