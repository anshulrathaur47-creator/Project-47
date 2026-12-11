"""Static notebook background: a cream dot-grid journal page with spiral binding, lying on a dark desk.
Writes public/bg.png (1080x1920). Everything else in the reel animates above this image."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1920
rng = np.random.default_rng(7)

# desk: dark walnut wood with grain
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
grain = np.sin(x * 0.018 + np.sin(y * 0.004) * 6 + rng.normal(0, 0.02, (H, W)).cumsum(1) * 0.02) * 0.5 + 0.5
fine = rng.normal(0, 1, (H, W)).astype(np.float32)
fine = np.asarray(Image.fromarray(((fine + 3) * 40).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)).resize((W, H)), np.float32) / 255
base = np.array([62, 40, 26], np.float32)
desk = base[None, None, :] * (0.75 + 0.35 * grain[..., None] + 0.2 * (fine[..., None] - 0.5))
img = Image.fromarray(desk.clip(0, 255).astype(np.uint8))

# page geometry
PX0, PY0, PX1, PY1 = 70, 34, W - 34, H - 30
page_mask = Image.new("L", (W, H), 0)
ImageDraw.Draw(page_mask).rounded_rectangle([PX0, PY0, PX1, PY1], 18, fill=255)

# drop shadow of the page
sh = Image.new("L", (W, H), 0)
ImageDraw.Draw(sh).rounded_rectangle([PX0 + 14, PY0 + 22, PX1 + 14, PY1 + 22], 24, fill=170)
sh = sh.filter(ImageFilter.GaussianBlur(26))
img = Image.composite(Image.new("RGB", (W, H), (12, 8, 5)), img, sh)

# paper: warm cream with fibres, mottling and a soft light falloff
paper = np.ones((H, W, 3), np.float32) * np.array([246, 238, 222], np.float32)
mott = rng.normal(0, 1, (H // 8, W // 8)).astype(np.float32)
mott = np.asarray(Image.fromarray(((mott + 3) * 40).clip(0, 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(18)), np.float32) / 255 - 0.5
fib = rng.normal(0, 1, (H, W)).astype(np.float32)
fib = np.asarray(Image.fromarray(((fib + 3) * 40).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255 - 0.5
light = 1.0 - 0.10 * (((x - W * 0.35) / W) ** 2 + ((y - H * 0.3) / H) ** 2) * 2.2
paper = paper * light[..., None] + mott[..., None] * 14 + fib[..., None] * 10
pimg = Image.fromarray(paper.clip(0, 255).astype(np.uint8))
d = ImageDraw.Draw(pimg, "RGBA")

# dot grid
for gy in range(PY0 + 70, PY1 - 30, 46):
    for gx in range(PX0 + 120, PX1 - 30, 46):
        d.ellipse([gx - 2.2, gy - 2.2, gx + 2.2, gy + 2.2], fill=(150, 140, 125, 120))
# faint margin line and page number corner
d.line([(PX0 + 96, PY0 + 10), (PX0 + 96, PY1 - 10)], fill=(214, 120, 120, 90), width=2)
# a faint coffee ring, low right
for k in range(3):
    r = 120 - k * 3
    cx, cy = 840, 1640
    d.ellipse([cx - r, cy - r * 0.96, cx + r, cy + r * 0.96], outline=(170, 120, 70, 34 - k * 8), width=7 - k * 2)
d.ellipse([cx - 112, cy - 108, cx + 112, cy + 108], fill=(190, 150, 100, 10))
img = Image.composite(pimg, img, page_mask)

# page edge: thin stack of pages along the bottom/right
d2 = ImageDraw.Draw(img, "RGBA")
for k in range(1, 6):
    d2.line([(PX0 + 20, PY1 + k * 1.6), (PX1 - 6, PY1 + k * 1.6)], fill=(220, 210, 192, 150 - k * 22), width=1)
    d2.line([(PX1 + k * 1.6, PY0 + 20), (PX1 + k * 1.6, PY1 - 6)], fill=(220, 210, 192, 150 - k * 22), width=1)
# inner edge shadow near the binding
grad = Image.new("L", (W, H), 0)
gd = ImageDraw.Draw(grad)
for i in range(70):
    gd.line([(PX0 + i, PY0), (PX0 + i, PY1)], fill=int(70 * (1 - i / 70) ** 2))
img = Image.composite(Image.new("RGB", (W, H), (120, 100, 80)), img, Image.fromarray((np.asarray(grad) * (np.asarray(page_mask) / 255)).astype(np.uint8)))

# spiral binding: punched holes + metal rings
d3 = ImageDraw.Draw(img, "RGBA")
for k in range(24):
    cy = PY0 + 64 + k * 77
    d3.ellipse([PX0 + 22, cy - 11, PX0 + 44, cy + 11], fill=(40, 28, 20, 255))
ring = Image.new("RGBA", (W, H), (0, 0, 0, 0))
rd = ImageDraw.Draw(ring)
for k in range(24):
    cy = PY0 + 64 + k * 77
    for w_, col in [(13, (40, 40, 44, 200)), (9, (150, 150, 158, 255)), (4, (226, 226, 232, 255))]:
        rd.arc([PX0 - 44, cy - 30, PX0 + 40, cy + 12], 200, 20, fill=col, width=w_)
ring_sh = ring.split()[3].filter(ImageFilter.GaussianBlur(5))
img.paste((10, 6, 4), (6, 8), ring_sh.point(lambda v: v * 0.6))
img = Image.alpha_composite(img.convert("RGBA"), ring).convert("RGB")

# overall vignette
vig = 1 - 0.32 * np.clip(((x - W / 2) / (W * 0.62)) ** 2 + ((y - H / 2) / (H * 0.62)) ** 2, 0, 1.5)
out = (np.asarray(img, np.float32) * vig[..., None]).clip(0, 255).astype(np.uint8)
Image.fromarray(out).save("public/bg.png", optimize=True)
print("public/bg.png")
