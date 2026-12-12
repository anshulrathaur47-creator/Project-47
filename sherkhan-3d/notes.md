# Sherkhan Asli Villain Nahi Tha — 3D story reel (2026-12-04)

**Input:** narration `input/sherkhan_narration.mp3` (83 s, from reel DgeYIK7vhCz) and story text `input/sherkhan_story.txt`.
**Output:** `exports/2026-12-04_sherkhan-3d_v1.mp4` — 1080x1920, 30 fps, H.264 + AAC.

## Story beats and grades
| Time | Beat | Grade / light |
|---|---|---|
| 0–23.1 | "Sab ki kahani": Sherkhan roars, stalks Mowgli, the animals love Mowgli, Sherkhan snarls from the bushes, everyone calls him cruel; a faint cracked heart = hidden pain | sepia, day |
| 23.1–24.1 | ◀◀ rewind (the sepia story plays backwards) | sepia + rewind |
| 24.1–28.4 | Cub Sherkhan walks the jungle with his mother; she nuzzles him on "maa" | warm memory, morning |
| 28.4–41.3 | Hunters arrive (seen from the cub in the grass), axes and rifles, a tree is felled, a shot and birds fly, the mother steps in front of her cub and falls | slowmo red vignette, gloom |
| 41.3–46.9 | Rain; the cub nudges his mother, cries; his heart cracks on "dil… dar" | night tint |
| 46.9–49.9 | Match-cut to the grown Sherkhan; he watches Mowgli play | normal, evening |
| 49.9–57.7 | His fear: the boy grows into a hunter with a rifle, swings an axe at the jungle, a mother monkey and her crying baby | slowmo, gloom |
| 57.7–73.2 | He faces "tomorrow" from the rock, guards the animals, they turn away without asking, he sits alone with a tear | normal, evening |
| 73.2–84.7 | Moral at sunset: his mother's glowing memory beside him, then Mowgli walks up and sits with him; crane out | golden, sunset |

## Look
- New `src/Tiger.tsx`: Bengal tiger with ring stripes (texture on turned spheres), a painted face texture
  (forehead arcs, temple stripes), white cheeks and brow spots, amber eyes, brow for anger/sadness, tears,
  roar jaw with fangs, crouch/sit/lie/fall poses, cub mode, glowing ghost mode; plus a rifle prop with muzzle flash.
- Mowgli is our own design (shirtless, olive shorts, messy hair), not the Disney look. Hunters: three new looks.
- Other cast from the kit: wolf, black bear, brown bear cubs, elephant, rhesus monkeys.
- Subtitles: narration only, static Devanagari. Handle @anshul_rathaur47 at the top.

## Render
Fast mode (no shadow maps, blob shadows). Kit files in `src/` are copies of `tools/story3d/lib` (this branch has no tools/ folder).
`npm i`, then `bash <workspace>/tools/story3d/scripts/render_chunks.sh $PWD Sherkhan 2540 0 1 2 3` and `finish.sh`.

## Timing
From Whisper word timestamps (the 58–71 s gap re-transcribed in short windows), so cuts may be off by a few frames.

## Preview fixes (v1)
- C: the cracked heart moved in front of the chin so it is in frame.
- F: bear moved aside; Mowgli peeks from beside it; wide shot from the bush side (Sherkhan's view).
- G: removed the bush the camera passed through.
- I: low-angle shots in front of the walking hunters; the rifle man stops, faces the camera, rifle on his shoulder.
- M: front three-quarter on the cub nudging his mother.
- R: both monkeys turned to three-quarter view.
- X: Mowgli climbs the rock in view (`rockY` follows the rock shape), wider lens, then the crane out.
