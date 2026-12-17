# @s47/assets: credits and licences

Everything in this package may be bundled into the Studio47 apps (web, Android, Windows).

## Fonts (`fonts/`)
33 families from the npm [@fontsource](https://fontsource.org) packages, latin + devanagari woff2 subsets only. SIL Open Font License 1.1, except Permanent Marker (Apache-2.0). Per-family packages and full licence texts: `fonts/OFL-LICENSES.md`. Rebuild: `node tools/fetch-fonts.mjs`.

## Sound effects (`sfx/`), all CC0 1.0, no credit required
- `impact-*`, `footstep-*`: "Impact Sounds" by Kenney (www.kenney.nl), CC0 1.0.
- `ui-*`: "Interface Sounds" by Kenney (www.kenney.nl), CC0 1.0.
- `whip-pan`, `whoosh-*`, `swoosh-reverse`, `boom`, `punch-hit`, `camera-shutter`, `sparkle`, `pop`, `glitch`, `ding`, `riser`, `downlifter`, `heartbeat`, `heart-break`, `typing`, `key-click`, `rain-loop`, `wind-loop`: made from code by the user's `tools/make_sfx.py` (noise, sine waves, envelopes), CC0 1.0.

Re-encoded to Ogg Opus (mono, 48 kHz, 28 kbps, silence trimmed except loops) by `node tools/build-audio.mjs`.

## Music beds (`music/`), CC0 1.0
`sad-piano` (70 bpm), `lofi-chill` (82 bpm), `masti-upbeat` (120 bpm): made from code by the user's `tools/make_sfx.py`. Ogg Opus stereo 64 kbps.

## Brand (`brand/`)
The user's own handle and colours. `media-times-logo.jpg` is the user's own "The Media Times .live" logo, used only for news reels.

## Skill index (`skills/`)
Names and descriptions of the user's Claude skills. `skills/docs/*.md` holds SKILL.md bodies only for skills under MIT / Apache-2.0 licences (or the user's own skills); the source repos and their copyright notices are listed in `skills/LICENSES.md`. Skills with unknown licences are indexed by description only. Rebuild: `node tools/build-skill-index.mjs`.

## Models (`models.catalog.json`)
Catalog only, no model files. MediaPipe models (Apache-2.0, Google) and Silero VAD (MIT) are fetched by `bash tools/fetch-models.sh`; the omnilingual ASR model (sherpa-onnx / Meta omnilingual ASR) is downloaded by the app on first use.
