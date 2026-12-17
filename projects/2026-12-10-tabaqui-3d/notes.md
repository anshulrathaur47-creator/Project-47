# Tabaqui aur Sher Khan — 3D story reel (2026-12-10)

**Input:** narration `public/audio.mp3` (70.9 s, reel DgwKji9MGM4; also in `assets/music/reel-DgwKji9MGM4_tabaqui.mp3`) and
story text `references/reel-DgwKji9MGM4_tabaqui.txt`. The txt skipped the middle part, so the subtitles for 26.5–53.7 s
come from the audio (Whisper, plus short re-transcribed windows for 4–7 s and 13–16 s).
**Output:** `exports/2026-12-10_tabaqui-3d_v1.mp4` — 1080x1920, 30 fps, H.264 + AAC.

## Story beats and grades
| Time | Beat | Grade / light |
|---|---|---|
| 0–4.5 | The jungle calls Tabaqui Sher Khan's "chaploos geedad": the pair walk, langurs point and laugh | sepia, day |
| 4.5–9.9 | Not for free scraps (a bone crossed out in red); he follows to repay an old debt (a golden thread ties him to the tiger) | normal, day |
| 9.9–16 | After the hunt he sits quietly near the tiger, then picks up the leftover bone | normal |
| 16–26.5 | Langurs laugh at him; Sher Khan snarls (he cowers), then ignores him and walks off; Tabaqui still follows | normal |
| 26.5–32.7 | Dip to black; a langur shrieks the alarm, the red wild dog pack runs at the camera, every animal flees | slowmo red vignette |
| 32.7–41.9 | Tabaqui runs the other way, reaches the rock, yelps a warning (red "!"); the tiger looks into his panting eyes | slowmo |
| 41.9–42.5 | ◀◀ rewind | sepia + rewind |
| 42.5–51.6 | Years ago: a jackal pup ringed by the same dogs (tears); young Sher Khan leaps in, roars, the dogs scatter; a glowing heart | warm memory, morning |
| 51.6–53.7 | Present: a tear in Tabaqui's eye | normal, evening |
| 53.7–58.2 | Sunset: the tiger stands guard on the rock with the jackal at his side; the golden thread again ("ehsaan ka karz") | golden, sunset |
| 58.2–63.3 | Moral: the langurs still gossip; a telephoto of what they see | golden |
| 63.3–72.5 | The two rest together on the rock, a gold heart rises, crane out | golden |

## Look (new this reel)
- `src/Jackal.tsx`: golden jackal Tabaqui (tan coat, grizzled saddle, cream throat, big ears with a nicked left ear,
  amber eyes, brows, tears, pant tongue, bone in mouth, sit/lie/run poses) and a pup variant (big head and eyes).
- Sher Khan: older darker coat with three claw scars over his right eye (`SHERKHAN_OLD`); a brighter young self for the
  flashback (`SHERKHAN_YOUNG`). Tiger model from the Sherkhan reel.
- Wild dogs: the kit wolf recoloured rust red (dhole) with glowing eyes (`Wolf colors` prop added in `src/Real.tsx`).
- Grey langurs, sloth bear, elephant from the kit. All our own designs (not the Disney look).
- Subtitles: narration only, static Devanagari. Handle @anshul_rathaur47 at the top.

## Render
Fast mode (no shadow maps). Kit files in `src/` are copies of `tools/story3d/lib` (plus Tiger.tsx and Jackal.tsx).
`bash ~/.claude/workspace/tools/story3d/scripts/render_chunks.sh $PWD Tabaqui 2175 0 1 2`, then
`bash ~/.claude/workspace/tools/story3d/scripts/finish.sh projects/2026-12-10-tabaqui-3d 2026-12-10_tabaqui-3d_v1.mp4 72.5`.

## Timing
From Whisper word timestamps, so cuts may be off by a few frames.
"मुफ़्त के टुकड़ों" is how the audio sounds (the txt says "maze ke tukdon").
