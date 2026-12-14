# Golu ka Potty Time (ASMR kids reel), 2026-12-14

**Brief:** user ran `/asmr-video doing potty`, then said "apne hisab se bana do" (make it your way).
No footage was given, so the whole reel is drawn in code.

## Idea
A cute potty-training reel for kids, with an ASMR sound feel. The character is **Golu**, a baby panda
(new character: orange star t-shirt, blue shorts). Story: he feels the urge, runs to the bathroom, sits on
the potty with a picture book, then "plop", tissue, flush, washes his hands with soap for 20 seconds and wins a
"Potty Champ" medal. The message for kids: go to the potty, flush, and wash your hands.

## Scene plan (36 s, 1080x1920, 30 fps)
| time | scene | camera / transition | sound |
|---|---|---|---|
| 0-4.5 | playroom: blocks drop, tummy rumbles, "!" | slow push, then punch-in with dutch tilt | block clicks, tummy gurgle, pop |
| 4.5-9 | hallway run past a BATHROOM sign | tracking low angle, feet close-up 6.9-8 s; whip-pan in | soft carpet footsteps |
| 9-13 | bathroom door opens, potty seat sparkles, heart | pull-back; zoom-through in | door creak, sparkle |
| 13-18.5 | sits on the potty reading, strain, PLOP, relief | close-up push; iris reveal in | thump, page flips, plop + drops |
| 18.5-21.5 | tissue roll unrolls | vertical push in | paper rustle, roll squeak |
| 21.5-25 | FLUSH button, top-down swirl, CLEAN! | flash, zoom-through, rotating camera | click, flush + refill |
| 25-31 | washing hands: tap, soap pump, foam, bubbles, 20 s timer | spin transition in | tap squeak, water stream, squish, bubble pops, ding |
| 31-36 | dance, medal, POTTY CHAMP banner, confetti, handle end card | flash + zoom settle; dip to black | sparkle, chime, ding |

## Decisions
- ASMR: no music. Every sound is soft and satisfying, made in numpy (`audio.py`) or taken from the CC0 library.
  Mixed to about -16 LUFS for Instagram (ASMR long-form would be -20, but this is a reel).
- Background follows the house rule: a colourful gradient per scene with drifting glow blobs, sparkles and a grid floor.
- Captions: short Hinglish lines, word by word, key words in yellow, lower third (y about 1205) and clear of the face.
- Handle @anshul_rathaur47 sits top-left for the whole reel, plus an end card.
- Kept it kid-safe: nothing is shown in the bowl. The "PLOP!" is a comic sticker and blue water drops.

## Files
- `make.py`: Pillow renderer (2x supersampled) piped into ffmpeg. `--frames a,b,c` saves preview stills.
- `audio.py`: sound design, writes `build/mix.wav`.
- Export: `exports/2026-12-14_golu-potty-asmr_v1.mp4`.
