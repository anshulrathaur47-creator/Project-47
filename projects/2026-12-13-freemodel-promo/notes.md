# FreeModel promo (2026-12-13)

Faceless tool-promo reel, user's **Phone wall** style. VO: `assets/music/freemodel_vo.mp3` (31.1 s), text: `references/freemodel_reel.txt`.

- Audio: VO only (user rule: no background music, no transition SFX). `script.json` sets `"music": ""` and `"sfx": false`.
- No Claude/Anthropic logo: a generic "AI Desktop" app. Small on-screen disclaimer:
  "Third-party API · Anthropic ki official service nahi" (desktop → end).
- Timing: Whisper looped on 10.6–28.9 s, so it was recovered with short windows; 13.9–17.2 is estimated.
- Scenes (new, `engine/freemodel.tsx`, registered in the phone-wall engine): bill → wallbuild → pricey → desktop → tokens → apikey → build3 → ctaword (CLAUDE) → freeend.
- Engine changes (workspace copy `tools/phone-wall-reel`, copies in `engine/`): `sfx: false` spec flag, empty music allowed.
- Render: `python3 tools/phone-wall-reel/make.py projects/2026-12-13-freemodel-promo/script.json --out exports/2026-12-13_freemodel-promo_v1.mp4`
