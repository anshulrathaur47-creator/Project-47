"""4K textures for the 3D map: NASA GIBS Blue Marble NG colour + ASTER GDEM shaded-relief detail,
India tinted navy. Writes public/tex/base.jpg, public/tex/p_<id>.jpg and public/tex.json, and adds
polygons (for 3D extrusion) + India outline rings to public/geo.json.
Run after prep_map.py.  Usage: python3 tools/prep_tex.py
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
from shapely.geometry import shape, MultiPolygon
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gibs import mosaic

ROOT = HERE + "/.."
MAPS = os.path.abspath(ROOT + "/../../assets/images/maps")
OUT = ROOT + "/public"
os.makedirs(OUT + "/tex", exist_ok=True)
geo = json.load(open(OUT + "/geo.json"))
plan = json.load(open(OUT + "/plan.json"))
LON0, LAT0, K, COS = geo["LON0"], geo["LAT0"], geo["K"], geo["COS"]
LON1, LAT1 = LON0 + geo["W"] / (K * COS), LAT0 - geo["H"] / K

india = unary_union([shape(f["geometry"]) for f in json.load(open(MAPS + "/india-composite.geojson"))["features"]])
states = {}
for f in json.load(open(MAPS + "/india_state.geojson"))["features"]:
    n = {"Orissa": "Odisha", "Uttaranchal": "Uttarakhand"}.get(f["properties"]["NAME_1"], f["properties"]["NAME_1"])
    states[n] = shape(f["geometry"]).buffer(0)

polys = lambda g: list(g.geoms) if isinstance(g, MultiPolygon) else [g]
W = lambda lon, lat: [round((lon - LON0) * K * COS, 2), round((LAT0 - lat) * K, 2)]


def detail(rel):
    """high-pass of the shaded relief -> multiplicative detail around 1.0 (sea and flat land stay 1)."""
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
    a = np.clip((a - 0.02) * 1.12, 0, 1) ** 0.95  # a bit of contrast
    # India mask
    m = Image.new("L", (w, h), 0); d = ImageDraw.Draw(m)
    P = lambda x, y: ((x - lon0) * ppd, (lat0 - y) * ppd)
    for p in polys(india.simplify(0.5 / ppd)):
        d.polygon([P(*c) for c in p.exterior.coords], fill=255)
        for r in p.interiors: d.polygon([P(*c) for c in r.coords], fill=0)
    m = np.asarray(m.filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32)[..., None] / 255
    lum = a @ np.array([0.3, 0.59, 0.11], np.float32)
    navy = np.stack([0.012 + lum * 0.07, 0.025 + lum * 0.12, 0.12 + lum * 0.42], -1)
    out = a * (1 - m) + navy * m
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(path, quality=90)
    return {"x0": W(lon0, lat0)[0], "y0": W(lon0, lat0)[1], "x1": W(lon1, lat1)[0], "y1": W(lon1, lat1)[1], "w": w, "h": h}


tex = {}
if "--patches-only" not in sys.argv:
    tex["base"] = build(LON0, LAT0, LON1, LAT1, 4096 / (LON1 - LON0), 6, 6, OUT + "/tex/base.jpg")
    tex["base"]["src"] = "tex/base.jpg"
    print("base", tex["base"])
else:
    tex = json.load(open(OUT + "/tex.json"))

groups = {}
for r in plan["ranks"]:
    groups[r["state"]] = [r["state"]]
    groups["d:" + r["district"]] = ["d:" + r["district"]]
old = {k for k in tex if k != "base"}
for k in old - set(groups): tex.pop(k)
for gid, names in groups.items():
    if gid in tex and "--force" not in sys.argv and os.path.exists(OUT + "/" + tex[gid]["src"]): continue
    if gid.startswith("d:"):  # district close-up patch
        x0, y0, x1, y1 = geo["districts"][gid[2:]]["lonlat"]
        cx, cy, span = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0)
        ext = max(span * 3.0, 2.0)
        ppd = min(2048, 4096 / ext)
        bm_level, rel_level = 7, 11 if ppd > 1900 else 10
    else:
        g = unary_union([states[n] for n in names])
        x0, y0, x1, y1 = g.bounds
        cx, cy, span = (x0 + x1) / 2, (y0 + y1) / 2, max(x1 - x0, y1 - y0)
        ext = max(span * 2.6, 4.0)
        ppd = min(910, 4096 / ext)
        bm_level, rel_level = 7, 9 if ppd > 470 else 8 if ppd > 235 else 7
    lon0, lon1 = cx - ext / 2, cx + ext / 2
    lat0, lat1 = cy + ext * 0.45, cy - ext * 0.55
    fid = gid.replace(" ", "_").replace("+", "__").replace("d:", "d_")
    t = build(lon0, lat0, lon1, lat1, ppd, bm_level, rel_level, OUT + f"/tex/p_{fid}.jpg")
    t["src"] = f"tex/p_{fid}.jpg"
    tex[gid] = t
    print(gid, t["w"], t["h"], round(ppd), rel_level)
json.dump(tex, open(OUT + "/tex.json", "w"), indent=1)

# polygons for extrusion + India outline rings
for n, g in states.items():
    if n not in geo["states"]: continue
    gs = g.simplify(0.006, preserve_topology=True)
    geo["states"][n]["poly"] = [[[W(*c) for c in p.exterior.coords]] + [[W(*c) for c in r.coords] for r in p.interiors]
                                for p in polys(gs) if p.area > 0.0004]
geo["indiaRings"] = [[W(*c) for c in p.exterior.coords] for p in polys(india.simplify(0.01)) if p.area > 0.02]
json.dump(geo, open(OUT + "/geo.json", "w"))
print("geo.json", os.path.getsize(OUT + "/geo.json") // 1024, "KB")
