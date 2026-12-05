# Ghasitaram ke 20 Saal ke Tajurbe ka Asli Sach — 3D story reel (2026-12-05)

**Input:** narration `input/ghasitaram_narration.mp3` (94.7 s, from reel Dgd3i-_iULz, @nishkarsh_stories) and story text `input/ghasitaram_story.txt`.
**Output:** `exports/2026-12-05_ghasitaram-3d_v1.mp4` — 1080x1920, 30 fps, H.264 + AAC.

## Story beats and grades
| Time | Beat | Grade / light |
|---|---|---|
| 0–31 | "Sab ki kahani": the town laughs at the moustached show-off; he twirls his moustache, claims "20 saal ka tajurba" (gold 20 medal), heaves a broken fruit cart and a clay pot lands on his head; "feku chand" (grinning moon); no shame, he grins | sepia, day |
| 31–32 | ◀◀ rewind | sepia + rewind |
| 32–36.5 | The truth: his two friends tied up by goons | warm memory, evening |
| 36.5–39.4 | The goon boss walks in at night; the town runs and slams its doors | slowmo red vignette, night |
| 39.4–58.4 | Nobody knows where to begin ("?"); the friends sit down scared; he puts on a show (twirl, chest out), steps in front, taps his head (20 medal); they stand up (courage flame) | night |
| 58.4–64.7 | He runs at the goons so they chase him; the friends think and get the idea (bulb) | day |
| 64.7–75.4 | The dark haveli door everyone fears; feet shot: he takes the first step and walks in | memory, evening |
| 75.4–96 | Moral at sunset by the town gate: he stands in front of his friends, arms spread; not foolishness (shakes head); hands on their shoulders (heart); they wave (like heart, comment bubble) | golden, sunset |

## Look
- All characters are our own designs (not the cartoon's): tall thin hero in a teal kurta and brown vest with a big curled
  handlebar moustache (new `handlebar` + `twirl` option in `Real.tsx`), a round friend in green, a thin friend in blue with
  glasses, a bald boss in black with shades and a gold chain (human `shades` added), two goons, townsfolk.
- New `src/Town.tsx`: painted houses with doors and shutters that slam shut, sweet shop, lamp posts that glow at night,
  a haveli with a dark doorway, banyan; props (fruit cart, matka, rope) and signs (20 medal, moon, ?, bulb, book, flame, heart, bubble).
- New light presets in `Stage.tsx`: `night`, `eveN`, `sunsetN` (sun toward +z, the open town gate).
- Subtitles: narration only, static Devanagari. Handle @anshul_rathaur47 at the top.

## Render
Fast mode (no shadow maps, blob shadows). Kit files in `src/` are copies of `tools/story3d/lib`.
`bash <workspace>/tools/story3d/scripts/render_chunks.sh $PWD Ghasitaram 2888 0 1 2 3`, then concat + mux `public/audio.mp3`.

## Timing
From Whisper word timestamps (gaps at 61.5–64.7 and 78–87 s re-transcribed in short windows), so cuts may be off by a few frames.
