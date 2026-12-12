"""Fetch NASA GIBS (public domain) EPSG:4326 tiles and mosaic them into a plate-carree image.

mosaic(layer, matrix, ext, level, lon0, lat0, lon1, lat1) -> PIL.Image (RGB) covering exactly that box
(lat0 = north edge, lat1 = south edge). Tiles are cached in ~/.cache/gibs.
"""
import io, os, math, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

BASE = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best"
CACHE = os.path.expanduser("~/.cache/gibs")
TILE = 512


def _tile(layer, matrix, ext, L, r, c):
    p = f"{CACHE}/{layer}/{L}/{r}_{c}.{ext}"
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True)
        url = f"{BASE}/{layer}/default/{matrix}/{L}/{r}/{c}.{ext}"
        for k in range(4):
            try:
                data = urllib.request.urlopen(url, timeout=60).read()
                break
            except Exception:
                if k == 3:
                    return Image.new("RGB", (TILE, TILE), (0, 0, 0))
        open(p, "wb").write(data)
    try:
        return Image.open(p).convert("RGB")
    except Exception:
        return Image.new("RGB", (TILE, TILE), (0, 0, 0))


def mosaic(layer, matrix, ext, L, lon0, lat0, lon1, lat1):
    span = 288.0 / 2 ** L
    ppd = TILE / span
    c0, c1 = int((lon0 + 180) // span), int((lon1 + 180) // span)
    r0, r1 = int((90 - lat0) // span), int((90 - lat1) // span)
    jobs = [(r, c) for r in range(r0, r1 + 1) for c in range(c0, c1 + 1)]
    with ThreadPoolExecutor(16) as ex:
        tiles = list(ex.map(lambda rc: _tile(layer, matrix, ext, L, *rc), jobs))
    big = Image.new("RGB", ((c1 - c0 + 1) * TILE, (r1 - r0 + 1) * TILE))
    for (r, c), im in zip(jobs, tiles):
        big.paste(im, ((c - c0) * TILE, (r - r0) * TILE))
    ox, oy = (c0 * span - 180), (90 - r0 * span)
    box = ((lon0 - ox) * ppd, (oy - lat0) * ppd, (lon1 - ox) * ppd, (oy - lat1) * ppd)
    return big.crop(tuple(int(round(v)) for v in box)), ppd
