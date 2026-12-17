# Machhar ki Lori — 3D story reel (2026-12-06)

**Input:** `input/narration.mp3` (63.7 s, reel DgmFSrxp9jO) and `input/story.txt`. Timing from Whisper (estimated).
**Output:** `exports/2026-12-06_machhar-lori-3d_v1.mp4`, 1080x1920, 30 fps.

## Story and grades
| Time | Beat | Grade |
|---|---|---|
| 0–7 | Woman sits up, covers ears at the buzz, claps; macro of the squashed mosquito | sepia old film |
| 7–7.9 | ◀◀ rewind | sepia + scanlines |
| 7.9–27.7 | Night: mosquito near the barred window, flies to the bed while she tosses with tension, circles her ear humming (gold music notes) | cool night |
| 27.7–31 | Lori: notes swirl around her face, she smiles in sleep | warm memory |
| 31–37.5 | She swats in sleep, mosquito dodges; perched on the sheet with a glowing red drop ("ek boond") | night |
| 37.5–43 | She lands on her arm; dark smoke (tiredness, pain) leaves the arm and turns to light inside her | night |
| 43–46.3 | "Jaan hatheli par": her hand looms above, a beating heart over the mosquito | night |
| 46.3–51.3 | She sleeps peacefully, then her hand moves and slaps | night |
| 51.3–54.2 | Squashed, silent | slow-mo red vignette |
| 54.2–57.9 | A small light rises from her, the last notes fade; the woman sleeps smiling | night |
| 57.9–65.4 | Dawn: sun through the window, she wakes rested and stretches; camera pulls back | golden dawn |

## Look
- Night room with full shadows (moonlight through window bars, lantern spot, dawn sun), reused from the 2026-12-01 machhar reel.
- New sleeper: young woman, bob hair, pink kurta, navy pants, bindi.
- Face close-ups from above with the head toward the top of frame. Local fix in `src/Real.tsx`: pupils hidden when eyes are closed (they poked through the lids).
- Subtitles: narration only, static Devanagari. Handle @anshul_rathaur47.
