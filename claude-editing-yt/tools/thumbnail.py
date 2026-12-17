"""YouTube thumbnail (1280x720) from a rendered frame of the video.
usage: python3 tools/thumbnail.py build/stills/s04_560.00s.png exports/thumbnail.jpg"""
import math, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

src, out = sys.argv[1], sys.argv[2]
W, H = 1280, 720
ORANGE, YELLOW, INK = (227, 121, 79), (255, 212, 59), (238, 241, 248)
F = lambda w, s: ImageFont.truetype(f'fonts/Poppins-{w}.ttf', s)

# background: deep night with an orange glow behind the text
bg = Image.new('RGB', (W, H), (8, 8, 14))
glow = Image.new('RGB', (W, H), (0, 0, 0)); d = ImageDraw.Draw(glow)
d.ellipse((-260, 80, 640, 820), fill=(120, 52, 30)); d.ellipse((700, -200, 1500, 500), fill=(40, 30, 90))
bg = Image.blend(bg, glow.filter(ImageFilter.GaussianBlur(160)), 0.85)

# right: the timeline frame on a tilted card with an orange rim
shot = Image.open(src).convert('RGB').crop((20, 380, 1240, 1060)).resize((760, 424), Image.LANCZOS)
card = Image.new('RGBA', (shot.width + 16, shot.height + 16), (0, 0, 0, 0))
m = Image.new('L', card.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, *card.size), 26, fill=255)
rim = Image.new('RGBA', card.size, ORANGE + (255,)); card.paste(rim, (0, 0), m)
sm = Image.new('L', shot.size, 0); ImageDraw.Draw(sm).rounded_rectangle((0, 0, *shot.size), 20, fill=255)
card.paste(shot, (8, 8), sm)
card = card.rotate(-5, resample=Image.BICUBIC, expand=True)
sh = Image.new('RGBA', card.size, (0, 0, 0, 0)); sh.paste((0, 0, 0, 190), (0, 0), card.split()[3])
cx, cy = 560, 150
bg.paste(sh.filter(ImageFilter.GaussianBlur(24)), (cx + 14, cy + 26), sh.filter(ImageFilter.GaussianBlur(24)))
oglow = Image.new('RGBA', card.size, (0, 0, 0, 0)); oglow.paste(ORANGE + (150,), (0, 0), card.split()[3])
bg.paste(oglow.filter(ImageFilter.GaussianBlur(30)), (cx, cy), oglow.filter(ImageFilter.GaussianBlur(30)))
bg.paste(card, (cx, cy), card)

d = ImageDraw.Draw(bg)
def spark(x, y, r, col, n=10):
    for k in range(n):
        a = k * math.tau / n
        d.line((x + math.cos(a) * r * 0.18, y + math.sin(a) * r * 0.18, x + math.cos(a) * r, y + math.sin(a) * r), fill=col, width=max(3, int(r * 0.16)))
def stroke_text(xy, s, font, fill, sw=8):
    d.text(xy, s, font=font, fill=fill, stroke_width=sw, stroke_fill=(6, 6, 10))

# left: title stack
spark(92, 92, 46, ORANGE)
stroke_text((150, 58), 'CLAUDE AI', F('Black', 54), INK, 6)
stroke_text((48, 150), 'VIDEO', F('Black', 150), INK)
stroke_text((48, 300), 'EDITING', F('Black', 150), ORANGE)
# yellow badge
bf = F('Black', 52); bt = 'A-to-Z GUIDE'; bw = d.textlength(bt, font=bf)
badge = Image.new('RGBA', (int(bw) + 60, 92), (0, 0, 0, 0)); bd = ImageDraw.Draw(badge)
bd.rounded_rectangle((0, 0, badge.width - 1, 91), 18, fill=YELLOW); bd.text((30, 10), bt, font=bf, fill=(20, 16, 0))
badge = badge.rotate(3, resample=Image.BICUBIC, expand=True); bg.paste(badge, (52, 478), badge)
d = ImageDraw.Draw(bg)
sf = F('ExtraBold', 40); a = 'Sirf text likho'; x0 = 60 + d.textlength(a, font=sf) + 22
stroke_text((60, 600), a, sf, INK, 5)
d.line((x0, 628, x0 + 52, 628), fill=YELLOW, width=7); d.polygon([(x0 + 48, 614), (x0 + 72, 628), (x0 + 48, 642)], fill=YELLOW)
stroke_text((x0 + 92, 600), 'video ready', sf, INK, 5)
# corner tag
d.rounded_rectangle((1110, 32, 1250, 92), 16, fill=ORANGE); d.text((1180, 62), '2026', font=F('Black', 38), fill=(26, 15, 10), anchor='mm')
bg.save(out, quality=92)
print('saved', out, bg.size)
