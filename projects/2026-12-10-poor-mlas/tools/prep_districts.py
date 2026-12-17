"""Add the plan's districts to public/geo.json (geo.districts[name] = {bbox, c, poly}) from the
datta07 India districts geojson (assets/images/maps/INDIA_DISTRICTS_datta07.geojson, not committed).
Run after prep_map.py, before prep_tex.py.  Usage: python3 tools/prep_districts.py
"""
import json, os
from shapely.geometry import shape, MultiPolygon

ROOT = os.path.dirname(os.path.abspath(__file__)) + "/.."
MAPS = os.path.abspath(ROOT + "/../../assets/images/maps")
OUT = ROOT + "/public"
geo = json.load(open(OUT + "/geo.json"))
plan = json.load(open(OUT + "/plan.json"))
LON0, LAT0, K, COS = geo["LON0"], geo["LAT0"], geo["K"], geo["COS"]
W = lambda lon, lat: [round((lon - LON0) * K * COS, 2), round((LAT0 - lat) * K, 2)]
polys = lambda g: list(g.geoms) if isinstance(g, MultiPolygon) else [g]
ALIAS = {"Shravasti": "SHRAWASTI"}

src = {}
for f in json.load(open(MAPS + "/INDIA_DISTRICTS_datta07.geojson"))["features"]:
    p = f["properties"]
    src[(p["district"], p["state"])] = shape(f["geometry"]).buffer(0)

geo["districts"] = {}
for r in [x for x in plan["ranks"] if "district" in x]:
    key = (ALIAS.get(r["district"], r["district"].upper()), r["state"].upper())
    g = src[key]
    big = max(polys(g), key=lambda p: p.area)
    c = big.centroid if big.contains(big.centroid) else big.representative_point()
    x0, y0 = W(g.bounds[0], g.bounds[3]); x1, y1 = W(g.bounds[2], g.bounds[1])
    gs = g.simplify(0.0015, preserve_topology=True)
    geo["districts"][r["district"]] = {
        "state": r["state"], "bbox": [x0, y0, x1, y1], "c": W(c.x, c.y), "ll": [round(c.x, 4), round(c.y, 4)],
        "lonlat": [round(v, 4) for v in g.bounds],
        "poly": [[[W(*q) for q in p.exterior.coords]] + [[W(*q) for q in ri.coords] for ri in p.interiors] for p in polys(gs) if p.area > 0.00005],
    }
    print(r["district"], len(geo["districts"][r["district"]]["poly"]), "polys", sum(len(p[0]) for p in geo["districts"][r["district"]]["poly"]), "pts")
# faint district grid (all districts of each parent state) for context when the camera dives in
geo["grid"] = {}
for st in sorted({r["state"] for r in plan["ranks"]}):
    rings = []
    for (d, s), g in src.items():
        if s != st.upper(): continue
        for p in polys(g.simplify(0.004, preserve_topology=True)):
            if p.area > 0.002: rings.append([[round(v, 1) for v in W(*q)] for q in p.exterior.coords])
    geo["grid"][st] = rings
    print("grid", st, len(rings), sum(len(r) for r in rings))
json.dump(geo, open(OUT + "/geo.json", "w"))
print("geo.json", os.path.getsize(OUT + "/geo.json") // 1024, "KB")
