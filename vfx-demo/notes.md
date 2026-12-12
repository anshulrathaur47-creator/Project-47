# FFmpeg VFX demo reel

Ask (2026-12-04): "Vfx wali skills se koi demo bana ke bhejo" — a demo of the three FFmpeg skills
(ffmpeg-color-grading-chromakey, ffmpeg-glitch-distortion-effects, ffmpeg-transitions-effects).

- 9:16, 1080x1920, 30 fps, 23.5 s. Export: `exports/2026-12-04_vfx-demo_v1.mp4`.
- Footage: clean plates from the sardi-documentary 3D film (`plates.sh`, uses `render.mjs --clean --fps 30`).
- Each effect: BEFORE on top, AFTER below, the skill name and the ffmpeg filter on screen.
  1. Teal & Orange (colorbalance + eq) on the village fire
  2. Vintage Film (curves=vintage + noise + vignette) on the village lane
  3. Green Screen Key: a planet on chroma green (made with colorkey), keyed with chromakey over the Himalaya
  4. RGB Split Glitch (rgbashift + scanlines, with glitch flickers) on the Earth
  5. VHS Tape (noise, chromashift, rgbashift, scanlines, curves=vintage) on the fog road
  6. Light Trails (lagfun) on the night city
- Transitions between segments are xfade, a different one each time, with its name on screen:
  pixelize, circleopen, slideup, radial, hblur, zoomin, fadeblack.
- Audio: masti-upbeat-120bpm (CC0, code-made) so every cut lands on a beat; whoosh/glitch SFX from
  `~/.claude/workspace/assets/sfx/generated` (CC0). About -15.7 LUFS, peaks under -1.4 dBTP.
- Gotcha: inside a big filtergraph `chromashift` gave a black picture until the format was pinned
  (`format=yuv444p,chromashift=...,format=yuv420p`).
