"""Build the map assets for the map-ranking engine.

Outputs (into <proj>/public/):
  map.jpg   satellite basemap (lon 55..110, lat -2..42), India tinted navy
  geo.json  {W,H,K, india: path, states: {name: {d, bbox:[x0,y0,x1,y1], c:[x,y]}}}
World coords: X = (lon-LON0)*K*COS, Y = (LAT0-lat)*K   (equirectangular, x squeezed by cos 22deg)
"""
import json, math, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
MAPS = os.path.abspath(ROOT + "/../../assets/images/maps")
OUT = ROOT + "/public"
os.makedirs(OUT, exist_ok=True)
SRC = {  # raw data (not committed; downloaded on first run)
    "india-composite.geojson": "https://raw.githubusercontent.com/datameet/maps/master/Country/india-composite.geojson",
    "india_state.geojson": "https://raw.githubusercontent.com/geohacker/india/master/state/india_state.geojson",
    "bm_4k_b.jpg": "https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-blue-marble.jpg",
}
os.makedirs(MAPS, exist_ok=True)
for f, u in SRC.items():
    if not os.path.exists(f"{MAPS}/{f}"):
        import urllib.request; urllib.request.urlretrieve(u, f"{MAPS}/{f}")

LON0, LON1, LAT0, LAT1 = 52.0, 113.0, 50.0, -6.0
K = 40.0
COS = math.cos(math.radians(22))
W = (LON1 - LON0) * K * COS
H = (LAT0 - LAT1) * K
IMG_S = 2.0  # image px per world px


def P(lon, lat):
    return ((lon - LON0) * K * COS, (LAT0 - lat) * K)


def polys(g):
    return list(g.geoms) if isinstance(g, MultiPolygon) else [g]


def path_d(g, tol):
    g = g.simplify(tol, preserve_topology=True)
    out = []
    for p in polys(g):
        if p.area < tol * tol * 4:
            continue
        for ring in [p.exterior] + list(p.interiors):
            pts = [P(x, y) for x, y in ring.coords]
            out.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    return "".join(out)


india = unary_union([shape(f["geometry"]) for f in json.load(open(MAPS + "/india-composite.geojson"))["features"]])
states_raw = {f["properties"]["NAME_1"]: shape(f["geometry"]).buffer(0) for f in json.load(open(MAPS + "/india_state.geojson"))["features"]}
RENAME = {"Orissa": "Odisha", "Uttaranchal": "Uttarakhand"}

geo = {"W": W, "H": H, "K": K, "COS": COS, "LON0": LON0, "LAT0": LAT0, "india": path_d(india, 0.01), "states": {}}
for name, g in states_raw.items():
    name = RENAME.get(name, name)
    x0, y0 = P(g.bounds[0], g.bounds[3])
    x1, y1 = P(g.bounds[2], g.bounds[1])
    rp = g.representative_point()
    big = max(polys(g), key=lambda p: p.area)
    c = big.centroid if big.contains(big.centroid) else big.representative_point()
    geo["states"][name] = {"d": path_d(g, 0.004), "bbox": [round(v, 1) for v in (x0, y0, x1, y1)], "c": [round(v, 1) for v in P(c.x, c.y)]}
json.dump(geo, open(OUT + "/geo.json", "w"))
print("geo.json", os.path.getsize(OUT + "/geo.json") // 1024, "KB", "W,H", W, H)

# --- basemap ---
src = Image.open(MAPS + "/bm_4k_b.jpg").convert("RGB")
SW, SH = src.size
box = ((LON0 + 180) / 360 * SW, (90 - LAT0) / 180 * SH, (LON1 + 180) / 360 * SW, (90 - LAT1) / 180 * SH)
iw, ih = int(W * IMG_S), int(H * IMG_S)
img = src.resize((iw, ih), Image.LANCZOS, box=box)
img = img.filter(ImageFilter.UnsharpMask(radius=3, percent=60, threshold=2))
img = ImageEnhance.Contrast(img).enhance(1.08)
img = ImageEnhance.Brightness(img).enhance(0.86)

# India mask
mask = Image.new("L", (iw, ih), 0)
dr = ImageDraw.Draw(mask)
for p in polys(india.simplify(0.003)):
    dr.polygon([(x * IMG_S, y * IMG_S) for x, y in (P(*c) for c in p.exterior.coords)], fill=255)
    for r in p.interiors:
        dr.polygon([(x * IMG_S, y * IMG_S) for x, y in (P(*c) for c in r.coords)], fill=0)
mask = mask.filter(ImageFilter.GaussianBlur(1.2))

a = np.asarray(img).astype(np.float32) / 255
lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
# navy tint: dark base + texture from luminance
navy = np.stack([0.01 + lum * 0.06, 0.02 + lum * 0.10, 0.11 + lum * 0.40], -1)
# add some blue noise blotches like the reference
rng = np.random.default_rng(3)
nz = rng.random((ih // 32 + 2, iw // 32 + 2)).astype(np.float32)
nz = np.asarray(Image.fromarray((nz * 255).astype(np.uint8)).resize((iw, ih), Image.BICUBIC)).astype(np.float32) / 255
navy[..., 2] *= 0.75 + 0.5 * nz
navy[..., 1] *= 0.8 + 0.4 * nz
m = (np.asarray(mask).astype(np.float32) / 255)[..., None]
out = a * (1 - m) + navy * m
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(OUT + "/map.jpg", quality=88)
print("map.jpg", iw, ih, os.path.getsize(OUT + "/map.jpg") // 1024, "KB")
