"""Prepare the Figma-AI realistic stills for InviteV4 (run from the project folder).
Writes public/v4/ai/: 1080x1920 JPGs of every still, plus cut-out layers:
  walk_santa.png + walk_plate.jpg (Santa separated from the village so he can walk over a panning plate)
  wave_hand.png + wave_plate.jpg  (waving hand separated so it can really wave)
"""
import os, numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
os.environ.setdefault("U2NET_HOME", "/home/user/Project-47/tools/models/rembg")
SRC = "/home/user/Project-47/assets/images/ai/2026-12-10-santa"
OUT = "public/v4/ai"; os.makedirs(OUT, exist_ok=True)
S = 1080 / 864
names = ["01-walk", "02-envelope-snow", "03-boots", "04-hands-open", "05-globe-hands", "06-wave"]
big = {}
for n in names:
    im = Image.open(f"{SRC}/{n}.png").convert("RGB").resize((1080, 1920), Image.LANCZOS)
    big[n] = im; im.save(f"{OUT}/{n}.jpg", quality=92)
sess = new_session("u2net")
def cut(im, box, pad=0):
    x0, y0, x1, y1 = [int(v * S) for v in box]
    crop = im.crop((x0, y0, x1, y1))
    a = np.array(remove(crop, session=sess, post_process_mask=True))[:, :, 3]
    full = np.zeros((1920, 1080), np.uint8); full[y0:y1, x0:x1] = a
    return full
def layer_and_plate(key, box, name, dil=15):
    im = big[key]; a = cut(im, box)
    rgba = np.dstack([np.array(im), a]); Image.fromarray(rgba).save(f"{OUT}/{name}.png")
    m = cv2.dilate((a > 30).astype(np.uint8) * 255, np.ones((dil, dil), np.uint8))
    plate = cv2.inpaint(cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR), m, 9, cv2.INPAINT_TELEA)
    cv2.imwrite(f"{OUT}/{name.split('_')[0]}_plate.jpg", plate, [cv2.IMWRITE_JPEG_QUALITY, 92])
    ys, xs = np.where(a > 30); print(name, "bbox", xs.min(), ys.min(), xs.max(), ys.max())
layer_and_plate("01-walk", (240, 680, 610, 1320), "walk_santa", 21)
layer_and_plate("06-wave", (40, 990, 235, 1250), "wave_hand", 11)
# envelope: hand-drawn polygon (rembg only finds the seal); the hole is filled with snow from just below it
im = np.array(big["02-envelope-snow"])
pts = (np.array([(92, 1038), (658, 922), (824, 1162), (300, 1274), (150, 1252)]) * S).astype(np.int32)
m = np.zeros(im.shape[:2], np.uint8); cv2.fillPoly(m, [pts], 255)
Image.fromarray(np.dstack([im, cv2.GaussianBlur(m, (0, 0), 2.5)])).save(f"{OUT}/env_letter.png")
md = cv2.GaussianBlur(cv2.dilate(m, np.ones((41, 41), np.uint8)), (0, 0), 12).astype(np.float32) / 255
shift = np.concatenate([im[270:], np.repeat(im[-1:], 270, axis=0)], axis=0)
plate = im * (1 - md[..., None]) + shift * md[..., None]
sh = cv2.GaussianBlur(m, (0, 0), 22).astype(np.float32) / 255 * 0.15
Image.fromarray((plate * (1 - sh[..., None])).clip(0, 255).astype(np.uint8)).save(f"{OUT}/env_plate.jpg", quality=92)
