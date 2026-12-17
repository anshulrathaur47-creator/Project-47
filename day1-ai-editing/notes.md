# Day 1 / 100 — AI Video Editing series intro (2026-12-05)

**Input:** voice-over `input/day1_vo.wav` (53 s) and script `input/day1_script.txt`.
**Output:** `exports/2026-12-05_day1-ai-editing_v1.mp4`: 1080x1920, 30 fps, H.264 + AAC, 54.3 s, -14 LUFS.
**Handle:** `@learnwithanshul.ai`. This is the user's page for this series.

## Decisions
- The user asked us **not** to use the visuals written in the txt file (face punch-in, Premiere timeline, split screen,
  waveform, timer graphic, comment-box arrow). Every visual here is our own idea; only the VO drives the scenes.
- Look: the "phone wall" style the user liked (violet-pink night, grid floor, glass cards, Poppins Black word-by-word
  captions with a yellow marker, whip/push/zoom/flash transitions with SFX). The engine is copied into this folder
  (`src/`, `make.py`); the new scenes are in `src/day1.tsx`.

## Scenes (start s → idea)
| Start | Scene | Visual |
|---|---|---|
| 0.0 | day | Our reels on a tilted phone wall; "DAY 00" rolls to "01 /100"; 100 dots, the first lights up |
| 2.15 | slow | Clock spins to 5:00 GHANTE for 1 reel; race: AI editors zoom to the finish, "TUM" crawls; PEECHE! stamp |
| 8.15 | nolaptop | "AGLE 100 DIN" + 10x10 calendar; NAHI CHAHIYE: expensive laptop (₹1.5 lakh) and heavy software (50 GB) crossed out |
| 12.25 | zeropro | Level gauge 0 to 100, "ZERO" turns into a gold "PRO" with a crown |
| 16.05 / 22.05 | map1 / map2 | 100-day roadmap: a winding path of levels (1-click cut, studio audio, Claude + Remotion with one of our reels as proof, AI b-roll + SFX) |
| 30.4 | money | Level 5 final: gold ₹ medal, FREELANCING, client types, coins burst |
| 34.2 | daily | Phone with a 1:00 ring, "ROZ SIRF 1 MIN KI VIDEO"; a THEORY book gets a NO! stamp and falls |
| 37.45 | prompt | Practical demo (raw to edited) and an exact prompt being typed and copied |
| 39.95 | chai | "100 DIN BAAD": PEHLE = 5 empty kulhads (5 ghante), AB = 1 hot kulhad (15 minute) |
| 44.95 | cta | Journey bar Day 1 to Day 100, comment "DAY 1", follow + subscribe, calendar flips to DAY 2 ("milte hain kal") |

## Timing
Whisper word times (the long no-VAD pass stopped at 16 s, so 16–53 s was re-transcribed in short windows; 22–25 s is
estimated). Cuts may be off by a few frames.

## Render
`python3 make.py script.json [--frames 30,120]` (stills go to `stills/`, the video to `exports/`).
