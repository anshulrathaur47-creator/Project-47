# Tom & Jerry-style cartoon story reel — "Tom villain nahi, sachcha dost tha"

- Input: `input/vo.mp3` (69 s Hinglish narration), `input/story.txt`
- Style: classic 2D cat-and-mouse slapstick, drawn fully in SVG code (`src/chars.tsx`).
  Our own original designs (blue-grey cat with a red collar and bell, brown mouse, a grumpy owner in a vest), not copies of the TV characters.
- Grades: sepia for "the story everyone tells" (old TV, chase, trap, frying pan, dizzy, angry),
  ◀◀ rewind into colour for "sach kuch aur tha", dream/red grades for the owner's threat and the "new cat" fear,
  warm for memories, gold sunset + mask reveal for the moral.
- 24 shots, signs for key words: devil horns (villain), hearts (dost), broken heart (nafrat), ? marks (bewakoof),
  crossed-out mouse bubble (dhamki), evil black cat (dusra billa), stage curtains (naatak), box trap (jaal),
  broom hits (daant), cheese at the hole (care), umbrella hug in rain (bachane wala), angry mask -> glowing heart (chhupa pyaar).
- Subtitles: narration only, static Devanagari. Handle @anshul_rathaur47.
- Timing from windowed Whisper (estimated).
- Render: `npx remotion render src/index.ts Cartoon out/raw.mp4`, then ffmpeg loudnorm -14 LUFS.
- Export: `exports/2026-12-06_tomjerry-cartoon_v1.mp4` (69.9 s, 25.8 MB)
