# Khargosh aur Kachhua — the rabbit who lost on purpose (2026-12-11)

Inputs: `assets/music/khargosh_kachhua_vo.mp3` (98 s narration), `references/2026-12-11_khargosh-kachhua_story.txt`.

## Story beats
- 0–10 s, sepia "story everyone tells": tortoise breaks the finish ribbon, rabbit napping under a tree with Zzz…
  then on "haarna chuna tha" one eye opens (he was awake).
- ◀◀ rewind into the night before: rabbit hops to the tortoise's mud hut, ears perk at the voices.
  Inside, the old mother (shawl, specs) coughs; the son says "inaam jeet gaya to dawa aa jayegi" (pouch sign, then a "दवा" bottle sign).
- Memory grade: the rabbit imagines one leap over the whole track; the tortoise would crawl from morning to evening.
- Sleepless night on his leaf bed: trophy (jeet ki aadat) on one side, medicine bottle on the other.
- Race morning: monkey referee drops the flag, rabbit runs "like lightning" (bolt sign + speed lines), stops under the tree,
  looks back at the sweating, trembling tortoise, closes his eyes and fakes sleep.
- Red slow-mo: tortoise passes, stops, sees the trembling whiskers, says nothing, smiles, walks on.
- Evening: tortoise wins, the jungle crowd (monkeys, fox, bear, crane, elephant) laughs at the rabbit.
- Sunset: rabbit walks home head down, hears the mother's laugh from the hut (bottle + pouch beside her), smiles with a tear, heart sign.
- Golden moral, camera cranes up over the glowing hut.

## Look / tech
- New cast, our own designs (`src/Bunny.tsx`): sandy rabbit with orange scarf and bib 7; green tortoise with yellow headband and bib 1; old mother tortoise.
- Story3d kit (Remotion + three.js), 2K 1440x2560, fast mode. Story in `src/Khargosh.tsx`.
- Subtitles: Devanagari narration only. Timing from Whisper (estimated).
- Audio: `tools/mix.py` = VO + light SFX (rewind swoosh, whooshes, sparkle/ding on signs, heartbeat at the stop), -14 LUFS.
- Render: `tools/render2k.sh 2989`, concat + mux.
