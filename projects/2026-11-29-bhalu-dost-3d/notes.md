# Bhalu Dost 3D: the friend who climbed the tree (ReelAudio-19355)

**Input:** `assets/music/ReelAudio-19355.mp3` (86.4 s Hindi narration), text in `references/ReelAudio-19355_hin.txt`.
- Timings come from Whisper (`--no-vad`); 32–42 s was re-transcribed in a short window.
- All timings are estimated.

**Twist:**
- Everyone calls the friend who climbed the tree selfish.
- The truth, in the first five seconds:
  - He climbed onto the low branch, grabbed his friend's hand and pulled.
  - The friend slipped in panic, with the bear a few steps away.
  - With shaking hands he climbed higher and sat in tears, praying, while the bear sniffed his friend, who was playing dead.
- When the bear left, he rushed down, but his friend turned away and called him a traitor. He said nothing.

## Look (fast mode: no shadow maps)
- **Forest clearing:**
  - one climbing tree, with a low branch at 2 m and a high one at 3.5 m
  - ten background trees, bushes, a path, grass
- **New characters:**
  - the climber: teal shirt, navy pants, stubble
  - the friend: mustard shirt, brown pants, moustache
  - a new Himalayan black bear model (`src/Bear.tsx`) with a cream chest "V"; it can walk, rear up and roar, and sniff
- **Grades:**
  - sepia old film for the story everyone tells (0–7.6 s) and the far view (50.7–55.4 s)
  - ◀◀ rewind
  - desaturated slow-motion with a red pulsing vignette for "the first five seconds"
  - a warm memory replay of the hand reaching down (55.4–59.9 s)
  - evening, then dusk, for the ending: the friend walks away, the climber prays from afar

## Render
Rendered in 750-frame chunks:

```
render_chunks2.sh <dir> Bhalu3D 2640 0..3
```

The chunks are joined, the narration is muxed in, and the result goes to `exports/2026-11-29_bhalu-dost-3d_v1.mp4`.
