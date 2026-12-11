# Humsafar Notebook: lyric reel on a static notebook page

**Input:** `assets/music/mere-humsafar-female.mp3` ("Mere Humsafar" OST, female version). Clip 1:10–1:40 (30 s), with a 1 s fade-out.
- Lyrics and timings come from Whisper (hi), worked out on a wider window because the 30 s clip on its own returned nothing.
- The word starts are estimates.
- Whisper heard "आस भी लगाए"; it is written as "जगाए" because that matches the next line ("आस को बुझाके").

## Lyrics written on the page
- ये इश्क़ तुम न करना, ये रोग ही लगा है
- दफ़न ख़ुद करे है, फिर सोग भी मना है (twice)
- फिर सोग भी मना है
- आशिक़ों के दिल में ये आस भी जगाए

## Design (user brief: static notebook bg; everything else animates above it)
- **Background:** `public/bg.png` from `make_bg.py`. A cream dot-grid journal page with spiral binding on a walnut desk, a faint coffee ring and a vignette. It never moves.
- **Floating layer:** zooms and pans with the lyrics; the camera keyframes are `CAM` in `src/Notebook.tsx`.
- **Handwriting:** Kalam Bold (Google Fonts, OFL). Each word is written left to right with a soft ink edge, timed to the singing, in navy ink. Key words are red: इश्क़, रोग, दफ़न, सोग, दिल, आस.
- **Fountain pen:** follows the writing tip and hops between words.
- **Second pass (the repeat):** a yellow highlighter swipe as each word is sung, plus red doodles: a circle on इश्क़, a wave under रोग, a circle on दफ़न, a double underline under सोग.
- **Signs for the words:**
  - इश्क़: a heart, and the roses bloom
  - रोग: the big rose droops and petals start falling
  - दफ़न: dried petals settle by the margin
  - सोग: ink tears fall and blot
  - big "फिर सोग भी मना है": red ink, a broken heart, tears
  - दिल: a red heart pops up
  - आस: a diya lights, with sparkles, while daisies grow
- **Stickers:** washi tape with pressed lavender, a rose branch, a dried-rose bouquet tied with twine.
- **All SVG assets are hand-made in code** (`src/assets.tsx`), so there are no licence issues.
- **Screen-space effects:** falling petals, dust motes, a drifting warm light leak, a soft flare on new sections.

## Render
```
npx remotion render src/index.ts Notebook out/notebook.mp4 --concurrency=4 --crf=18
```
Rendering takes about 1 minute. The output is `exports/2026-11-29_humsafar-notebook_v1.mp4`.
