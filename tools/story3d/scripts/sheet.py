"""usage: python3 sheet.py <out.jpg> <cols> img1.png img2.png ...  -> contact sheet at 216x384 per tile"""
import sys
from PIL import Image
out, cols, fs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).resize((216, 384)) for f in fs]
rows = (len(ims) + cols - 1) // cols
W = Image.new("RGB", (216 * cols, 384 * rows))
for i, im in enumerate(ims): W.paste(im, ((i % cols) * 216, (i // cols) * 384))
W.save(out, quality=85)
