"""Search Openverse for CC images and download full-size copies via the Openverse thumb proxy.
usage: python3 fetch.py <outdir> "<query>" [n]"""
import json, sys, os, urllib.request, urllib.parse, subprocess
out, q = sys.argv[1], sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 6
os.makedirs(out, exist_ok=True)
u = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
    {"q": q, "page_size": 20, "license_type": "commercial", "mature": "false"})
res = json.loads(subprocess.run(["curl","-s","-m","40",u],capture_output=True,text=True).stdout)["results"]
res = [r for r in res if (r.get("width") or 0) >= 900][:n]
meta = []
slug = q.replace(" ", "-")[:24]
for i, r in enumerate(res):
    fn = f"{out}/{slug}_{i}.jpg"
    try:
        subprocess.run(["curl","-s","-f","-m","60","-o",fn,f"https://api.openverse.org/v1/images/{r['id']}/thumb/?full_size=true"],check=True)
    except Exception as e:
        print("fail", r["id"], e); continue
    meta.append({"file": os.path.basename(fn), "id": r["id"], "title": r["title"], "creator": r.get("creator"),
                 "license": r["license"], "license_version": r.get("license_version"), "source": r["foreign_landing_url"],
                 "w": r["width"], "h": r["height"]})
with open(f"{out}/meta.jsonl", "a") as f:
    for m in meta: f.write(json.dumps(m) + "\n")
print(q, len(meta))
