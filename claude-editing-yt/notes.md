# Claude se Video Editing — YouTube video (2026-12-04)

**Brief:** professional 16:9 YouTube tutorial on the user's Hindi/Hinglish voiceover
(`input/voiceover.mp3`, 12:17) and script (`input/script.txt`).
Title: "Claude se Video Editing Kaise Kare (2026 Complete A-to-Z Guide)".

## Output
- `exports/2026-12-04_claude-editing-yt_v1.mp4` — 1920x1080, 30 fps, H.264 + AAC, 12:29 (VO + 12 s end screen), 97 MB (2-pass ~0.86 Mbps so it fits GitHub)
- High-quality master (CRF 18, 179 MB, best for the YouTube upload): `build/claude-editing.mp4` — not in git (over 100 MB); rebuild with `node render.mjs`
- `exports/2026-12-04_claude-editing-yt_thumbnail.jpg` — 1280x720
- `exports/2026-12-04_claude-editing-yt_youtube.md` — titles, description with chapters, tags, pinned comment

## How it is built
Code-only motion graphics (no stock footage), dark "Claude orange" theme, Poppins / Inter / JetBrains Mono.
- `src/kit.js` drawing primitives, `src/ui.js` UI mockups (Claude Code terminal, timeline, Remotion Studio,
  browser, file tree, video player with captions), `src/common.js` cue helpers.
- `src/scenesA.js` hook → workflow, `src/scenesB.js` setup, `src/scenesC.js` steps 1–4, mistakes, outro.
- `src/cues.json` — every scene/element is timed to a named cue from Whisper word timestamps of the VO.
- `build.mjs` bundles one HTML page (fonts embedded) and writes `build/sfx.json` (SFX cue list + music sections).
- `audio/mix.py` — VO as-is + synth lo-fi bed (88 bpm, chords per section, ducked ~22 dB under speech) +
  ~300 SFX (whooshes on every transition, pops, ticks, typing, dings), loudness -14 LUFS, true peak < -0.5 dBTP.
- `render.mjs` — Playwright Chromium workers → ffmpeg; `--stills t1,t2` for preview frames.
- `tools/thumbnail.py` — thumbnail from a rendered frame.

Rebuild: `npm i && node build.mjs && python3 audio/mix.py && node render.mjs --workers 4`.

## Decisions
- Transitions vary: wipe (accent bar), slide/up with motion blur, zoom-through, fade; each has a matching whoosh.
- Chapter tag top-left, handle @anshul_rathaur47 bottom-right (hidden on the end screen).
- No emoji in on-screen text (no emoji font in the render browser).
- Whisper dropped ~136 s of the VO in 16 gaps; those were re-transcribed in silence-split chunks and the
  cue times inside them are estimated. Tell the user timing may need small nudges.

## Script claims not verified
"Claude Motion" built-in feature, "AutoEdit Creator Mode", "ChatCut" (mentioned in the 4-ways section).
The Remotion commands (`npx create-video`, `npx remotion skills add`, license rule ≤3 people = free) match remotion.dev docs.
