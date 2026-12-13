# Prahaar Reel 2 (Netflix promo, 26/11 Kasab trial)

- VO: `assets/music/prahaar-reel2-vo.mp3` (57.8 s); script: `references/2026-12-13-prahaar-reel2-script.txt`.
- User asked for **realistic visuals**. Used real CC photos from Openverse (courtroom, gavel, Bombay High Court, Taj, CST, Gateway, press photographers, Indian police, X-ray, candles memorial), not AI images, so no paid credits. Credits in `CREDITS.md`.
- No photos of the accused or real attack photos; no Netflix logo (text end card only).
- Layout: blurred colour fill + sharp photo band (y 430–1430, red rules), key-word stamp above, Devanagari word-by-word subtitles below, grain + vignette, thriller grade.
- Transitions per cut: whip, swipe, zoom-through, glitch RGB split, flash, dip from black; SFX boom/shutter/whoosh/riser; code-made drone bed (`public/drone.wav`).
- Timing: silencedetect + Whisper windows (Whisper missed 9.8–39.9 in the full pass). Word timing inside a line is spread evenly (estimated).
- `fetch.py` = Openverse search + full-size download through the Openverse thumb proxy (Flickr CDN is blocked here).
- Render: `REMOTION_BROWSER=<headless shell> npx remotion render src/index.ts Prahaar out/raw.mp4`, then loudnorm → `exports/2026-12-13_prahaar-reel2_v1.mp4`.
