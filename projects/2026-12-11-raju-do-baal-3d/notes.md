# Raju ke Do Baal, 3D story reel (2026-12-11)

- **Inputs:** narration `assets/music/raju_do_baal_vo.mp3` (71.0 s), story text `references/2026-12-11_raju-do-baal_story.txt`.
- **Audio vs txt:** the audio says "nange pair, neeli chaddi mein Bheem ke peeche ghoomta rehta tha" (txt has no "neeli chaddi"); subs follow the audio.
- **Output:** `exports/2026-12-11_raju-do-baal-3d_v1.mp4`, 1440x2560 (2K) 30 fps, 2178 frames.

## Cast (our own cartoon designs, not copies of any show)
- Raju: small kid, bald with **two curly hairs** (new `twoHairs` look in src/Real.tsx, can glow), yellow vest, blue shorts, barefoot. Young Raju in the memory has full hair.
- Bheem: saffron dhoti, red vest. Mangal Singh: black turban, black beard, maroon vest, bow. Vaid ji: white beard, saffron kurta. 10 villagers.

## Story / grades
- Present (day): walk through the village, feet shot (barefoot), close-up of the two hairs, villagers laugh; slow-mo "nobody knew" with "?" signs, glowing hairs, heart; Bheem lifts a boulder, crowd cheers, Raju quiet behind, laughs it off; Bheem's arm on his shoulder + heart.
- ◀◀ rewind into memory: jungle path, Mangal Singh in the bushes draws the bow, green poison arrow crawls in slow motion, Bheem unaware, Raju sees (eye sign), runs, jumps in front, hit + shake, green poison glow, falls.
- Night: vaid's hut, cot, diya, stars and moon; vaid grinds herbs, Raju wakes, sits up, hair falls away, two hairs remain (glow).
- Present: hand on heart (secret), looks at cheering Bheem (fear he'd blame himself), golden glowing hairs + heart (gawahi), sunset walk together for the moral.

## Render
- `tools/render2k.sh 2178` (300-frame chunks, muted) then mux `out/mix.wav` (narration as-is + reverse swoosh on rewind, arrow whoosh, hit, heartbeat, sparkles; -14 LUFS).
