"""Map data for the delimitation (Lok Sabha seats) reel.

1. Splits the old (pre-2014) "Andhra Pradesh" polygon of geo.json into today's Andhra Pradesh and Telangana,
   using the Telangana districts of INDIA_DISTRICTS_datta07.geojson (outer edges stay the same as the neighbours).
2. Builds NASA GIBS ground patches (Blue Marble colour + ASTER relief, India tinted navy) for the states the
   camera dives into. Writes public/tex/p_<state>.jpg and public/tex.json.
Usage: python3 tools/prep_seats.py [--force]
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import shape, MultiPolygon
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gibs import mosaic

ROOT = HERE + "/.."
MAPS = os.path.abspath(ROOT + "/../../assets/images/maps")
OUT = ROOT + "/public"
geo = json.load(open(OUT + "/geo.json"))
LON0, LAT0, K, COS = geo["LON0"], geo["LAT0"], geo["K"], geo["COS"]
LON1, LAT1 = LON0 + geo["W"] / (K * COS), LAT0 - geo["H"] / K
polys = lambda g: list(g.geoms) if isinstance(g, MultiPolygon) else [g]
W = lambda lon, lat: [round((lon - LON0) * K * COS, 2), round((LAT0 - lat) * K, 2)]

india = unary_union([shape(f["geometry"]) for f in json.load(open(MAPS + "/india-composite.geojson"))["features"]])
states = {}
for f in json.load(open(MAPS + "/india_state.geojson"))["features"]:
    n = {"Orissa": "Odisha", "Uttaranchal": "Uttarakhand"}.get(f["properties"]["NAME_1"], f["properties"]["NAME_1"])
    states[n] = shape(f["geometry"]).buffer(0)

# ---- 1. Andhra Pradesh / Telangana split
dist = json.load(open(MAPS + "/INDIA_DISTRICTS_datta07.geojson"))["features"]
tg = unary_union([shape(f["geometry"]).buffer(0) for f in dist if f["properties"]["state"] == "TELANGANA"]).buffer(0.01)
old_ap = states["Andhra Pradesh"]
states["Telangana"] = old_ap.intersection(tg).buffer(0)
states["Andhra Pradesh"] = old_ap.difference(states["Telangana"]).buffer(0)
# keep only real pieces (drop slivers along the cut)
for n in ("Telangana", "Andhra Pradesh"):
    states[n] = unary_union([p for p in polys(states[n]) if p.area > 0.02])


def entry(g):
    x0, y0, x1, y1 = g.bounds
    a, b = W(x0, y1), W(x1, y0)
    c = g.representative_point() if n == "Andhra Pradesh" else g.centroid
    gs = g.simplify(0.006, preserve_topology=True)
    return {"bbox": [a[0], a[1], b[0], b[1]], "c": W(c.x, c.y),
            "poly": [[[W(*q) for q in p.exterior.coords]] + [[W(*q) for q in r.coords] for r in p.interiors] for p in polys(gs) if p.area > 0.0004]}


for n in ("Telangana", "Andhra Pradesh"):
    geo["states"][n] = entry(states[n])
    print(n, geo["states"][n]["bbox"], len(geo["states"][n]["poly"]))
json.dump(geo, open(OUT + "/geo.json", "w"))

# ---- 2. ground patches
def detail(rel):
    r = np.asarray(rel.convert("L")).astype(np.float32)
    lo = np.asarray(rel.convert("L").filter(ImageFilter.GaussianBlur(max(4, rel.width / 120)))).astype(np.float32)
    return np.clip(1 + (r - lo) / 110.0, 0.45, 1.6)


def build(lon0, lat0, lon1, lat1, ppd, bm_level, rel_level, path):
    w, h = int((lon1 - lon0) * ppd), int((lat0 - lat1) * ppd)
    col, _ = mosaic("BlueMarble_ShadedRelief_Bathymetry", "500m", "jpeg", bm_level, lon0, lat0, lon1, lat1)
    col = col.resize((w, h), Image.BICUBIC)
    rel, _ = mosaic("ASTER_GDEM_Greyscale_Shaded_Relief", "31.25m", "jpg", rel_level, lon0, lat0, lon1, lat1)
    rel = rel.resize((w, h), Image.LANCZOS)
    a = np.asarray(col).astype(np.float32) / 255
    a = np.clip(a * detail(rel)[..., None], 0, 1)
    a = np.clip((a - 0.02) * 1.12, 0, 1) ** 0.95
    m = Image.new("L", (w, h), 0); d = ImageDraw.Draw(m)
    P = lambda x, y: ((x - lon0) * ppd, (lat0 - y) * ppd)
    for p in polys(india.simplify(0.5 / ppd)):
        d.polygon([P(*c) for c in p.exterior.coords], fill=255)
        for r in p.interiors: d.polygon([P(*c) for c in r.coords], fill=0)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32)[..., None] / 255
    lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
    navy = np.stack([0.012 + lum * 0.07, 0.025 + lum * 0.12, 0.12 + lum * 0.42], -1)
    out = a * (1 - m) + navy * m
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(path, quality=88)
    return {"x0": W(lon0, lat0)[0], "y0": W(lon0, lat0)[1], "x1": W(lon1, lat1)[0], "y1": W(lon1, lat1)[1], "w": w, "h": h}


src = json.load(open(ROOT + "/../2026-12-09-poor-districts/public/tex.json"))
tex = {"base": src["base"]}
if os.path.exists(OUT + "/tex.json"):
    tex.update(json.load(open(OUT + "/tex.json")))
DIVE = ["Uttar Pradesh", "Maharashtra", "West Bengal", "Bihar", "Tamil Nadu", "Madhya Pradesh", "Karnataka", "Gujarat",
        "Rajasthan", "Andhra Pradesh", "Kerala", "Delhi"]
for n in DIVE:
    fid = n.replace(" ", "_")
    if n in tex and "--force" not in sys.argv and os.path.exists(OUT + "/" + tex[n]["src"]): continue
    x0, y0, x1, y1 = states[n].bounds
    cx, cy, span = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0)
    ext = max(span * 2.6, 4.0)
    ppd = min(910, 4096 / ext)
    bm_level, rel_level = 7, 9 if ppd > 470 else 8 if ppd > 235 else 7
    lon0, lon1 = cx - ext / 2, cx + ext / 2
    lat0, lat1 = cy + ext * 0.45, cy - ext * 0.55
    t = build(lon0, lat0, lon1, lat1, ppd, bm_level, rel_level, OUT + f"/tex/p_{fid}.jpg")
    t["src"] = f"tex/p_{fid}.jpg"
    tex[n] = t
    json.dump(tex, open(OUT + "/tex.json", "w"), indent=1)
    print(n, t["w"], t["h"], round(ppd), rel_level, flush=True)
json.dump(tex, open(OUT + "/tex.json", "w"), indent=1)
print("done")
