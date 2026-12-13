---
name: pro-editor
description: The professional short-form editor's rulebook, code kit and QC check. Load it before planning or reviewing ANY reel (fact/explainer, 3D story, lyric, promo) made in code with Remotion/three.js/ffmpeg, and run its qc.py on every export. Covers hook, pacing (15-30 changes/min), shot variety and cutting craft, camera motion, transitions, word-by-word captions and safe zones, motion-graphics easing, number visualisation, VO/sound, colour and 3D look-dev, story beats, export settings and Instagram/Shorts algorithm facts.
---

# Pro editor

The full researched playbook with sources is `reference.md` (read the section you need). This file is the working version. **The user's own preferences always win** (see CLAUDE.md and the latest feedback). For example, for this user the default audio is **VO only**: no background music and no transition SFX unless they ask.

## 1. Plan the edit (before writing scene code)
1. **Story beats** (scale to length): hook 0–3 s → promise 3–6 s → escalation → bigger escalation → twist/peak (with a breath before it) → payoff + loop/CTA. Each beat must be bigger, closer or stranger than the last. Keep the hook question open until the 70% mark.
2. **Shot list from Whisper words:** a new shot on almost every spoken line.
   - Aim for **15–30 visual changes per minute**: median shot ~2–2.5 s, none held static longer than ~3 s.
   - Allow 1–2 longer 3–5 s holds at emotional beats.
   - Cut 1–2 frames *before* the word start.
   - Vary size (wide → medium → close → extreme close) and angle (low = awe, high = small, dutch 8–15° = unease or masti, overhead = scale, POV).
   - Never put two identical framings back to back; change at least 30° or one shot size on same-subject cuts.
   - Keep screen direction (180° rule).
3. **Visual for every noun or number** within 0.5 s of the word. Show big numbers as relatable units, side-by-side with the multiplier, or as a step-by-step zoom out from human scale.
4. **Hook:**
   - Frame 0 is already moving and shows the subject: no fade-in, black, logo or intro.
   - Picture, text and VO say the same thing within 2 s, because many viewers watch muted.
   - Open with the most dynamic shot plus a snap zoom (100→115–130% in 4–6 frames).
5. **Re-hook every 5–8 s:** a new question, a "lekin…", a number escalation, or a location change.
6. **Ending:** land within 0.5 s of the payoff. Loop into frame 1 if possible. A short send/share CTA ("ye us dost ko bhejo jo…") beats "like". Show the handle.

## 2. Build it (use `kit/ProKit.tsx`)
Copy `kit/ProKit.tsx` into the project's `src/`. It provides:
- `TransitionLayer` + `Shot[]`: whipL/whipR (directional blur), zoom-through, up-swipe, flash, dip; about 9 frames total, applied to the picture layer only.
  - The default between shots is a plain **cut**; use a designed transition for a change of place, time or topic, roughly every 3–5 cuts.
  - Never use the same move twice in a row.
  - Use flash only for shock or a big reveal, and dip for a time skip.
- `Captions`: word-by-word pop, `*key*` words on an accent marker (1–3 per line max), 1–4 words per beat, band y≈1000–1250, white with dark stroke.
- `Counter`: ease-out roll with Indian grouping, a tabular font and a landing pulse (0.8–1.5 s).
- `Vignette`, `Grain` (2–5%) and `SafeZone` (debug overlay for stills only).
- Shake: smooth noise (`noise1`), amplitude ≈ 1% of camera distance; never per-frame random jitter.

**Motion rules:**
- Nothing linear: entrances ease-out, exits ease-in, moves ease-in-out.
- Overshoot 5–15%, anticipation 2–5%, stagger 2–4 frames (≤ 0.5 s total).
- One focal element at a time; dim the rest.
- Every held shot gets a 2–5% eased push-in or a camera drift.

**Safe zone (1080×1920):** keep text, faces, handle and key objects inside **x 65–900, y 270–1250**. The top 270 px is background only, and nothing important goes below y 1300 (Instagram caption/UI).

**3D look-dev (three.js):**
- Key light 30–45° plus fill at 20–50% plus rim; warm key, cool fill.
- ACES tone mapping; hemisphere/env light so shadows are never pure black.
- Fog matched to the background for depth.
- 24–35 mm-like FOV for wides, 50–85 mm for close-ups.
- Avoid flat CG with texture noise, varied colours, and grain plus vignette in post.
- Never put the camera inside or behind geometry (check the first frame of every shot).

**Colour:** correct, then use one consistent grade per reel (a CSS `contrast(1.05–1.1) saturate(1.1–1.2)` on the picture layer is fine). Use 3–5 palette colours, avoid pure #000/#fff albedo, and add a 10–25% vignette.

## 3. Audio
- **VO chain:** `highpass=f=90, deesser, acompressor=ratio=2.5:attack=10:release=100, loudnorm=I=-14:TP=-1.5:LRA=7`, then **`aresample=48000`**, because loudnorm outputs 192 kHz otherwise.
- **Music (only if wanted):** 18–22 dB under the VO, ducked 6–12 dB.
- **SFX (only if wanted):** synced ±1 frame; whoosh on whips, boom on zoom-through.
- Use 10–30 ms fades on every audio edit. A short silence before the twist adds impact.

## 4. Review loop (always)
1. Render stills on the shot boundaries plus mid-shots. Read the sheet and check: camera not inside objects, subject visible, text inside the safe zone, captions not covering faces, no black frames.
2. Fix, then render the full video.
3. Export: H.264 High, yuv420p, constant 30 fps, AAC 48 kHz, `+faststart`, BT.709, crf 20–21, maxrate 6–12M, under 100 MB.
4. **Run QC** and fix every WARN that is not a deliberate choice:
   ```bash
   python3 skills/pro-editor/scripts/qc.py exports/<file>.mp4 --safe out/qc_safe.jpg
   ```
   It checks size, fps, codec, pixel format, audio, faststart, file size, frame-0 luma, cuts per minute, median and longest shot, first cut time, LUFS and true peak, and writes first, last and safe-zone stills.
5. Watch once with sound and once muted (does it still make sense?). Verify spelling, numbers and Devanagari shaping in frame grabs.

## 5. Platform facts (2025–26)
- **Instagram's top signals:** watch time, likes per reach and **sends per reach**; sends drive reach to non-followers.
- Instagram demotes reposts and watermarked re-uploads.
- Use Trial Reels to A/B test two hooks.
- **YouTube Shorts:** "viewed vs swiped away" is the key metric, so the first second decides.
- Length: fact reels about 25–45 s, story reels 30–60 s, as long as the story needs and no longer.

## 6. Specialist skills to pull in (vetted 2026-12-13, see `references/pro-editor-skill-repos.md`)
Fetch/link them in a fresh container with `bash tools/external/fetch_pro_skills.sh` (pinned commits, no installers run).

| Job | Skill(s) |
|---|---|
| Shot planning: lens, angle, movement, light per line | `cinematography-director`, `three-d-mise-en-scene`, `three-d-staging` |
| 3D story shorts in three.js + Remotion (acting, camera, QA) | `cartoon-3d-short`, `three-d-body-animation`, `three-d-lookdev`, `three-d-quality-review` |
| Fact/explainer looks (Kurzgesagt, Vox, 3B1B, maps…) | `kaomei-explainer-video` (132 templates), `motion-styles` (74 looks), `charlie947-vox-explainer`, `heygen-com-vox-explainer` |
| Numbers and charts | `chart-animation`, `animated-chart`, `animated-infographic`, `milestone-reveal` |
| Motion quality / "not AI slop" review | `motionmaxxing`, `animation-principles`, `motion-art-direction` |
| Hooks, scripts, retention, titles | `yt-script` (21 hook formulas), `yt-retention`, `yt-package`, `yt-shorts`, `yt-viral` |
| Sound design (only when the user wants SFX/music) | `soundexpert`, `sound-effects`, `real-music` |
| Captions as separate alpha clip / 3D captions | `captions`, `camera-3d-captions` |
| Lyric / music videos | `vocaloid-style-mv` (test Devanagari), `music-mv` |
| Blender pipeline (we have 4.0; these target 5.x, use as reference) | `procedural-blender-animation`, `blender-*` |
| Final vertical export | `reel-export` |
