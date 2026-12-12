import sys
from PIL import Image, ImageDraw
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
w, h = 640, 360
rows = (len(files) + cols - 1) // cols
S = Image.new("RGB", (cols * w, rows * h), (0, 0, 0))
d = ImageDraw.Draw(S)
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB").resize((w, h))
    S.paste(im, ((i % cols) * w, (i // cols) * h))
    d.text(((i % cols) * w + 6, (i // cols) * h + h - 16), f.split("/")[-1], fill=(255, 255, 0))
S.save(out, quality=85)
