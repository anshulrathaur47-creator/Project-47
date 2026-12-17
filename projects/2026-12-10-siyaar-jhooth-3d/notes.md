# Siyaar ka Jhooth (Bandar-Magarmach sequel), 3D story reel

- **Inputs:** narration `assets/music/sher_jhooth_reel.mp3` (56.2 s) and text `references/2026-12-10_sher-jhooth_story.txt`.
- **Audio vs txt:** the txt says "Sher" (lion) and "Sher bade shikari ke jaal mein phas gaya", but the narration clearly says **siyaar** (jackal) and that **beta** (the son croc) is caught. The reel follows the audio. The middle part missing from the txt was taken from the audio:
  "kyunki dost ke bheje jamun wo roz nadi mein phenk deta tha. Gusse mein beta siyaar par jhapta, par siyaar zor se chillaya: 'Shikari! Yahan magarmach hai!'"
- **Output:** `exports/2026-12-10_siyaar-jhooth-3d_v1.mp4`, 9:16 1080x1920, 30 fps, 1735 frames.

## Cast (new looks)
- Papa croc: old grey-olive skin (memories: younger olive). Son croc: bright green. Maa croc: brown.
- Monkey friend "Raju": golden-brown rhesus with a blue scarf.
- Old jackal vaid: grizzled grey coat, notched ear.
- Hunter: red turban, moustache, dark vest, rope net.

## Look and grades
- Sepia opening: the famous "monkey's heart" story, a heart that cracks and gets an X ("jhooth").
- Normal golden-hour "now"; warm "memory" grade for the vaid's lie, the sick mother, the friendship thread, "jamun mat khilana", and the jamuns thrown in the river.
- Red "slowmo" for the lunge, the shout and the net.
- Signs: heart (dil), cracked heart + X (jhooth), golden friendship thread that snaps red, glowing jamun bunch (asli dawa), jamun + X (mat khilana), red "!" (chillaya), the net.

## Sets
- River bank (shared `River`), jamun tree with berries, the jackal's cave (open dome, fire with point light, herb pots), bushes.

## Render
- Fast mode, 3 chunks of 750 frames, `finish.sh`.
- Timings from Whisper (`--lang hi --no-vad`).
