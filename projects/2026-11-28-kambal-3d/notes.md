# Kambal 3D: the beggar who waited for a blanket (ReelAudio-87676)

**Input:** `assets/music/ReelAudio-87676.mp3` (82.7 s Hindi narration), text in `references/ReelAudio-87676_hin.txt`.
- Timings come from Whisper (`--no-vad`).
- The first line was garbled, so its time was set by hand (0–1.5 s).
- All timings are estimated.

**Story:** a freezing day. An old beggar sits on the footpath all day; his bowl stays empty. At dusk a boy coming home promises to bring him a blanket and goes inside, then forgets: phone, dinner, bed. The beggar waits all night under the street lamp, watching the boy's lit window until it goes dark. In the morning the boy remembers and runs out with the blanket, but it is too late. Warm replays show the beggar's hope through the evening and night. At the end the boy kneels and covers him with the blanket, and the camera cranes up into the dawn fog.

## Look
- Same realistic-lighting kit (`src/Real.tsx`).
- **Street:** footpath and road, a boundary wall with a gate, the boy's house (door, a window that glows warm until 41 s), neighbouring houses, a sodium street lamp with a light cone at night, drifting fog, and the empty steel bowl.
- **Breath:** puffs of vapour from both characters.
- **Room:** bed, a desk lamp, moonlight at night, and on a chair the folded blue blanket meant for the beggar.
- **Light, in order:** dawn fog, then a quick time-lapse (with a clock icon on screen) to day and evening, then night, then dawn fog again.
- **Grades:** cold blue grade outdoors; warm memory grade for the replays.
- **New characters:**
  - the beggar: an old man with white hair and stubble, a thin shawl, barefoot
  - the boy: navy jacket, red muffler and backpack in the evening; home clothes in the morning
  - two passers-by

## Decisions
- The death is shown quietly: he slumps with his eyes closed and stops breathing out vapour.
- Subtitles: narration only, static Devanagari at the lower third.
- Audio: used as-is, with a 1.6 s hold at the end.

## Render
Rendered in 750-frame chunks:

```
render_chunks2.sh <dir> Kambal3D 2520 0..3
```

The chunks are joined and muxed with `public/audio.mp3`, and the result goes to `exports/2026-11-28_kambal-3d_v1.mp4`.
