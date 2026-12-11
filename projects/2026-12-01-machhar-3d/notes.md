# Machhar 3D: the mosquito was a mother (ReelAudio-28594)

**Input:** `assets/music/ReelAudio-28594.mp3` (91.2 s Hindi narration), text in `references/ReelAudio-28594_hin.txt`. Timings come from Whisper (`--no-vad`, full coverage) and are estimates.

**Twist:**
- Everyone slaps a mosquito in a second, calling it a blood-sucking pest. But she was a mother fighting for her eggs.
- Male mosquitoes never come near people. Only a mother risks it, beside a sleeping giant who could end her with one twitch of his hand.
- Her tiny wings shook with fear. She wanted only one drop, so her babies could come into the world.
- She landed on his arm, and one slap ended her. He brushed his hand off and slept on.

## Look: full shadows this time (the user asked for proper shadows)
- **A night room:**
  - mud-plaster walls, a wooden floor, a barred window
  - a bed with a sheet, pillow and blanket
  - a bedside lantern, a clay water pot, a flower pot on the sill, a tied-up mosquito net
- **Shadow maps:**
  - moonlight through the window bars (2048 px directional, PCF soft), so the bar shadows fall across the bed
  - a flickering lantern spotlight (1024 px)
  - golden dawn sun through the same window at the end
  - a fake light shaft and dust motes in the beam
- **New models** (`src/Mosquito.tsx`):
  - **Mother mosquito:** a striped abdomen that turns translucent so the eggs inside glow, banded legs, wings that fold at rest and fan in flight and shiver when she is afraid, big glossy eyes with lids, sad brows, a tear and a proboscis. She can also be squashed.
  - **Male mosquito:** bushy feathered antennae.
  - **A palm** for the slap.
- **The man:** white vest-shirt, blue lungi, moustache. He sleeps on his back; his hand twitches, he brushes his arm and turns over.
- **Signs:**
  - glowing eggs on "माँ"
  - the male sipping nectar from the sill flower on "नर मच्छर"
  - a glowing red drop on "एक बूंद"
  - an imagined warm scene of eggs on the pot's water hatching into tiny mosquitoes on "बच्चे इस दुनिया में आ सकें"
  - a white flash and shake on the slap; the egg glow fades on "शांत हो गई"
- **Grades:**
  - sepia old film for the story everyone tells (0–7.3 s, 57.4–60.9 s), then ◀◀ rewind
  - cool blue night
  - a red pulsing vignette for "the first five seconds"
  - warm memory grades
  - golden dawn for the moral

## Render
Rendered in 750-frame chunks:

```
render_chunks2.sh <dir> Machhar3D 2790 0..3
```

The chunks are joined, the narration is muxed in, and the result goes to `exports/2026-12-01_machhar-3d_v1.mp4`.
