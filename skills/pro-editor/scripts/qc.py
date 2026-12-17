#!/usr/bin/env python3
"""Pro-editor QC for a finished reel.

usage: python3 qc.py <video.mp4> [--safe out.jpg]

Checks and prints PASS/WARN per item:
  - format: 9:16, >=1080 wide, constant 30 fps, H.264 High, yuv420p, AAC 48 kHz, faststart, < 100 MB
  - frame 0 is not black (hook must start on picture)
  - cuts per minute + median shot length (scene detection), longest static hold
  - loudness: integrated LUFS (target -14 +-1) and true peak (<= -1.0 dBTP)
  - first/last frame + optional safe-zone overlay still for a visual check
"""
import json, re, subprocess, sys, statistics, os

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path])
    return json.loads(r.stdout)

def say(ok, label, detail):
    print(f"{'PASS' if ok else 'WARN'}  {label}: {detail}")
    return ok

def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    path = sys.argv[1]
    safe_out = sys.argv[sys.argv.index("--safe") + 1] if "--safe" in sys.argv else None
    info = probe(path)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"]["duration"]); size_mb = int(info["format"]["size"]) / 1e6
    w, h = v["width"], v["height"]
    fr = v.get("r_frame_rate", "0/1"); n, d = fr.split("/"); fps = float(n) / float(d)
    afr = v.get("avg_frame_rate", fr); n2, d2 = afr.split("/"); afps = float(n2) / max(float(d2), 1)
    score = 0; total = 0
    def chk(ok, *args):
        nonlocal score, total
        total += 1; score += 1 if say(ok, *args) else 0
    chk(abs(w / h - 9 / 16) < 0.01 and w >= 1080, "size", f"{w}x{h}")
    chk(abs(fps - 30) < 0.05 and abs(afps - 30) < 0.2, "fps", f"r={fps:.2f} avg={afps:.2f} (constant 30)")
    chk(v["codec_name"] == "h264" and v.get("profile", "").startswith("High"), "codec", f"{v['codec_name']} {v.get('profile')}")
    chk(v.get("pix_fmt") == "yuv420p", "pix_fmt", v.get("pix_fmt"))
    if a:
        chk(a["codec_name"] == "aac" and a.get("sample_rate") == "48000", "audio", f"{a['codec_name']} {a.get('sample_rate')} Hz {a.get('channels')} ch")
    else:
        chk(False, "audio", "no audio stream")
    with open(path, "rb") as f:
        head = f.read(4096 * 16)
    moov, mdat = head.find(b"moov"), head.find(b"mdat")
    chk(moov != -1 and (mdat == -1 or moov < mdat), "faststart", "moov before mdat" if moov != -1 else "moov not at start")
    chk(size_mb < 100, "file size", f"{size_mb:.1f} MB (GitHub < 100)")

    # frame 0 brightness
    r = run(["ffmpeg", "-hide_banner", "-i", path, "-frames:v", "1", "-vf", "scale=64:-1,signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"])
    m = re.search(r"YAVG=([\d.]+)", r.stderr + r.stdout)
    y0 = float(m.group(1)) if m else 0
    chk(y0 > 25, "frame 0", f"luma {y0:.0f}/255 (no black/fade-in opening)")

    # scene cuts (picture changes; transitions count as cuts)
    r = run(["ffmpeg", "-v", "info", "-i", path, "-vf", "scale=270:-1,select='gt(scene,0.28)',showinfo", "-an", "-f", "null", "-"])
    cuts = [float(x) for x in re.findall(r"pts_time:([\d.]+)", r.stderr)]
    merged = []
    for c in cuts:
        if not merged or c - merged[-1] > 0.35: merged.append(c)
    edges = [0.0] + merged + [dur]
    shots = [b - a2 for a2, b in zip(edges, edges[1:]) if b - a2 > 0.05]
    cpm = len(merged) / dur * 60
    med = statistics.median(shots) if shots else dur
    chk(12 <= cpm <= 40, "pacing", f"{len(merged)} cuts, {cpm:.1f}/min (target 15-30), median shot {med:.2f}s, longest {max(shots):.1f}s")
    first_cut = merged[0] if merged else dur
    chk(first_cut <= 3.5, "hook cut", f"first visual change at {first_cut:.2f}s (<= 3 s)")

    # loudness
    if a:
        r = run(["ffmpeg", "-v", "info", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"])
        txt = r.stderr
        I = re.findall(r"I:\s+(-?[\d.]+) LUFS", txt); tp = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", txt)
        if I:
            Iv = float(I[-1]); chk(abs(Iv + 14) <= 1.0, "loudness", f"{Iv:.1f} LUFS (target -14 +-1)")
        if tp:
            tpv = float(tp[-1]); chk(tpv <= -1.0, "true peak", f"{tpv:.1f} dBTP (<= -1.0)")

    # stills for eyes
    base = os.path.join(os.getcwd(), "qc_" + os.path.splitext(os.path.basename(path))[0])
    for name, ts in (("first", 0), ("last", max(0, dur - 0.1))):
        run(["ffmpeg", "-y", "-v", "error", "-ss", str(ts), "-i", path, "-frames:v", "1", "-vf", "scale=540:-1", f"{base}_{name}.jpg"])
    if safe_out:
        sx = w / 1080
        box = f"drawbox=x={int(65*sx)}:y={int(270*sx)}:w={int(835*sx)}:h={int(980*sx)}:color=lime@0.9:t={int(6*sx)}"
        mid = dur * 0.5
        run(["ffmpeg", "-y", "-v", "error", "-ss", str(mid), "-i", path, "-frames:v", "1", "-vf", f"{box},scale=540:-1", safe_out])
    print(f"\nQC score {score}/{total}. Stills: {base}_first.jpg, {base}_last.jpg" + (f", safe-zone {safe_out}" if safe_out else ""))
    print("Also check by eye: captions/faces inside the green box, spelling + numbers, muted watch makes sense.")

if __name__ == "__main__":
    main()
