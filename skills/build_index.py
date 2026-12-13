#!/usr/bin/env python3
"""Regenerate skills/INDEX.md from every skills/*/SKILL.md (run after adding a skill)."""
import os, re
HERE = os.path.dirname(os.path.abspath(__file__))
CATS = [
    ("Start here (our own)", r"^(pro-editor|story-3d-reel|style-ui-explainer|spotify-lyric-reel|watch|video-use|openmontage)$", None),
    ("3D animation, Blender, cinematography", None, r"\b(3d|three\.js|blender|camera|cinematograph|rig|lookdev|staging|voxel|low-poly|minecraft)\b"),
    ("Music, lyric and MV", None, r"\b(lyric|music|song|mv|beat|notes|bhajan)\b"),
    ("Sound design and audio", None, r"\b(sound|sfx|audio|foley|lufs|podcast)\b"),
    ("Captions and typography", None, r"\b(caption|subtitle|subs|typograph|kinetic type|lower third)\b"),
    ("Motion graphics, charts, explainers", None, r"\b(motion|chart|infographic|explainer|animation|animated|graph|data)\b"),
    ("YouTube / growth: hooks, scripts, retention, packaging", None, r"\b(youtube|hook|retention|thumbnail|title|script|viral|channel|shorts)\b"),
    ("Remotion, HyperFrames, ffmpeg tooling", None, r"\b(remotion|hyperframes|ffmpeg|render|export)\b"),
    ("Editing styles for footage (talking head, events, ads…)", None, r"."),
]
rows = []
for n in sorted(os.listdir(HERE)):
    p = os.path.join(HERE, n, "SKILL.md")
    if not os.path.isfile(p): continue
    txt = open(p, encoding="utf-8", errors="ignore").read(6000)
    m = re.search(r"^description:\s*(.+?)(?=^\w[\w-]*:|^---)", txt, re.S | re.M)
    d = re.sub(r"\s+", " ", (m.group(1) if m else "")).strip().strip('"\'|> ')
    d = re.split(r"(?<=[.!?])\s", d)[0][:180]
    link = os.readlink(os.path.join(HERE, n)) if os.path.islink(os.path.join(HERE, n)) else ""
    src = link.split("/")[2] if link.startswith("../tools/external/") else "own copy"
    rows.append((n, d, src))
done, out = set(), ["# All skills (central folder)\n",
    f"{len(rows)} skills, one folder. Real folders are our own or copied skills; the rest are links into `tools/external/<repo>`.",
    "Set up in a fresh container with `bash skills/setup.sh`; rebuild this file with `python3 skills/build_index.py`.",
    "Rules for every edit: load **pro-editor** first.\n"]
for title, name_re, desc_re in CATS:
    sel = [r for r in rows if r[0] not in done and ((name_re and re.search(name_re, r[0])) or (desc_re and re.search(desc_re, (r[0] + " " + r[1]).lower())))]
    if not sel: continue
    out += [f"\n## {title} ({len(sel)})\n", "| Skill | What it does | Source |", "|---|---|---|"]
    for n, d, s in sel:
        out.append(f"| `{n}` | {d.replace('|', '/')} | {s} |"); done.add(n)
open(os.path.join(HERE, "INDEX.md"), "w").write("\n".join(out) + "\n")
print(f"INDEX.md: {len(rows)} skills")
