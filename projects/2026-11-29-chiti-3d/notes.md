# Chiti 3D: the elephant who lay down for the ants (ReelAudio-30424)

**Input:** `assets/music/ReelAudio-30424.mp3` (71.3 s Hindi narration), text in `references/ReelAudio-30424_hin.txt`.
- Timings come from Whisper (`--no-vad`); the last 11 s were re-transcribed separately.
- All timings are estimated.

**Twist:**
- The famous version: a tiny ant climbs to the elephant's ear and the giant falls, while the jungle laughs.
- The truth: the elephant smelled a storm coming and stomped to warn the ants, whose years of grain were drying outside the anthill. The ants thought he was showing off. One climbed into his ear to shout at him, then saw the black clouds and asked for help.
- The elephant smiled and lay down: his body became a wall against the wind and his ears spread over the grain like an umbrella. From far away the jungle only saw the ant at his ear and the elephant on the ground.

## Look and speed (the user asked: fewer shadows so it renders faster)
- No shadow maps at all.
- A soft blob shadow under the elephant instead.
- Light foliage: 5 trees and 1,400 grass cards.
- Grain drawn as one instanced mesh of 900 pieces.

**New models:**
- **Elephant:** wrinkled skin, a trunk chain that hangs or curls up to sniff, ears that spread into umbrellas, tusks, eyes with lids, a smile. It can stomp, lie down and fall.
- **Ants:** shiny three-part bodies with six walking legs and antennae. The hero ant has big eyes and angry brows. Worker ants carry grain. All ants are scaled up for macro shots.

**Weather:** morning, then gloom, then a storm (dark clouds, wind dust, rain streaks, lightning), then golden light after the storm.

**Grades:** sepia old-film for the famous version (start) and the "far" view (58.9–62.8 s), where two langurs laugh in a tree.

## Render
Rendered in 750-frame chunks:

```
render_chunks2.sh <dir> Chiti3D 2190 0..2
```

The chunks are joined and muxed with `public/audio.mp3`, and the result goes to `exports/2026-11-29_chiti-3d_v1.mp4`.
