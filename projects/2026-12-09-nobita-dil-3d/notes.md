# Nobita — "Future gadget se nahi, dil ne badla" (3D story reel)

- Input: `input/narration.mp3` (53.6 s VO), `input/story.txt` (user's text). Also saved as `assets/music/nobita-dil-ne-badla.mp3` and `references/nobita-dil-ne-badla_hin.txt`.
- Timing: Whisper small + windowed re-transcription (`input/nobita-dil-ne-badla.words.json`). Subtitles follow the **audio**, which differs from the txt in places
  ("bina gadget ke Gian se akele lad gaya", "Sewashi ne Doraemon ko bheja", "gadgets ke baad bhi haarta raha"). Line 2 wording is a best guess.
- Format: 1440x2560 (2K), 30 fps, 1656 frames (53.6 s + 1.6 s tail). Fast mode (no shadow maps).
- Characters are **our own designs**, not the cartoon looks: glasses boy in a teal shirt, a pearl-white + teal robot with a visor face and LED eyes,
  red-saree bride / lavender-saree Shizuka, orange-saree Jaiko, silver-shirt Sewashi, purple-shirt bully, grey-haired father.

## Grades (twist story)
| t (s) | grade | what |
|---|---|---|
| 0–6.0 | sepia | the story everyone tells (zero marks, happy wedding) |
| 6.0–6.55 | rewind ◀◀ | |
| 6.55–19.8 | normal | the real future: bride walks away, Jaiko, business crash, debt to Sewashi, robot sent, gadgets fail |
| 19.8–26.3 | night | robot has to go back; tears turn to resolve |
| 26.3–35.7 | slowmo | fight alone, falls twice, gets up, bully gives up |
| 35.7–40.5 | memory | "main jeet gaya", hug, heart |
| 40.5–end | golden / sunset | father's answer, gadgets struck out, glowing heart in chest |

## Sets
Classroom (blackboard, desks), wedding garden (flower arch, string lights), future room (neon city window, debt pile, portal), park (brick wall, houses, lamp, moon at night).

## Signs for words
"zero" → red 0 · "kyun chuna" → heart then ? · "thi hi nahi" → heart breaks in two · "barbaad" → falling chart + coins · "karz" → ₹ pile and ₹ signs ·
"bheja" → portal · "test" → red 0 · "khushi" → smiley · "dukh" → teardrop · "gadget se nahi" → gadget orbs with a red X · "dil ne badla" → glowing heart.

## Render
`bash ~/.claude/workspace/tools/story3d/scripts/render_chunks.sh` (chunks 0 1 2), then `finish.sh` → `exports/2026-12-09_nobita-dil-3d_v1.mp4`.
