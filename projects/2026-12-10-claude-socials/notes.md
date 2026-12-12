# Claude Se Instagram, YouTube & All Socials Automate (2026 Guide)

- **Input:** user's Hinglish script (`references/2026-12-10_claude-socials-automation_script.txt`) + voiceover `input/vo.wav` (232.5 s).
- **Brief:** "Visuals apne hisab se banana tum", so the visuals were my choice.
- **Output:** `exports/2026-12-10_claude-socials-automation_v1.mp4`. 16:9, 1920x1080, 30 fps, about 3:54.

## Look

- Phone-wall family (the style the user liked):
  - deep violet/pink night background with a perspective grid floor and glows
  - glass UI cards
  - Poppins word-by-word captions with yellow markers on key words
  - Anton headlines
- Claude-like clay (#D97757) and cream palette, but our own code-drawn 12-ray spark and our own chat/settings mock-ups. No official logos.
- Platform tiles are generic: brand colour + simple glyph + name.
- Section chip with a progress bar (top left) and @anshul_rathaur47 (top right) on every frame.
- A different transition at every cut (whip, push, zoom, flash, cube, iris, glitch) with motion blur and a matching SFX.
- Lofi bed (code-made, CC0), ducked under the VO.

## Scene plan (34 scenes)

| Time | Scene |
|---|---|
| 0–33 s INTRO | 5 tabs uploading one video → glitch "copy-paste zamana" → one prompt to Claude → research/caption/schedule pipeline → title card |
| 33–65 s MCP | "Claude seedhe post kaise karta hai?" → M-C-P letters → plug/USB-C analogy → pehle vs ab → analytics demo chart (labelled demo data) |
| 65–124 s STEP 1 | chapter card → 3 options → Buffer & Metricool free → Blotato (solo creator, 12 platforms, comments/DMs) → Postiz (open-source, 30+) → Settings › Customize › Connectors › Add custom connector → URL paste → OAuth allow → `claude mcp add` terminal |
| 124–179 s STEP 2 | chapter card → final.mp4 ready (our Tabaqui reel on a phone) → brand-voice skill file → the full prompt typed live with highlights → three different captions → tool calls → vidIQ outlier ideas (demo data) |
| 179–215 s STEP 3 | chapter card → weekly autopilot loop → 2 safety rules → rule 1: no password bots, only official API/OAuth → rule 2: draft mode, check for 30 s |
| 215–234 s OUTRO | 10–15 hrs → 10 min → comment "AUTOMATE" flood → like / subscribe / bell with handle |

## Timing

- Whisper (`--lang hi --no-vad`) for the word timings.
- The windows Whisper skipped were re-run with `whisper_window.py`.
- 149–152 s ("Lekin har platform ke liye alag text likho") was hallucinated by Whisper, so it was estimated by hand.
- 142–161 s has no captions because the prompt is typed on screen in sync with the VO.

## Fact notes (checked 2026-12-10)

- Blotato MCP URL `https://mcp.blotato.com/mcp`. Add it in Customize › Connectors › Add custom connector.
- Postiz: the Claude OAuth URL is `https://mcp.postiz.com/mcp-oauth-dynamic`; it is also in Claude's connector directory. The video shows the short `mcp.postiz.com`.

## Files

- `build_spec.py`: caption lines + scene list → `src/spec.json`. Run it after any timing change.
- `src/ui.tsx` (16:9 kit), `src/scenesA.tsx`, `src/scenesB.tsx`, `src/Video.tsx` (transitions, captions, audio mix).
- `stills.mjs <prefix> <frames…>`: quick JPEG stills. `sheet16.py`: 16:9 contact sheet.
- Render:
  ```
  npx remotion render src/index.ts Socials out/raw.mp4 --concurrency=4 --gl=swangle --browser-executable=$REMOTION_BROWSER
  ```
  Then run ffmpeg loudnorm to -14 LUFS.
- `node_modules` is a symlink to `../2026-12-08-kalia-3d/node_modules`.
