# 99 wala saanp (Saap-Seedhi kahani) — 3D story reel

Input: narration `assets/music/saanp-99.mp3` (57.8 s, from reel DgwPhtRRBda) + text `references/2026-12-10-saanp-99_hin.txt`.
Timing from Whisper (`assets/music/saanp-99.words.json`).

Story beats (grades): sepia "story everyone tells" (villain snake with red eyes bites the goti on 99, goti slides down,
kids shout "phir se!") → ◀◀ rewind → warm memory (sister reaches 100, game over, lid closes, box into the steel almirah,
darkness; the snake winks and bites on purpose so brother and sister keep playing, heart, laughter) → kids grow up,
phones, dusty box on top of the almirah → night, inside the box: the snake still at 99, waiting, a tear →
golden moral: the grown siblings play again, the snake smiles with a heart → follow.

New models in `src/Saanp.tsx`: canvas-drawn board (1–100, ladders, small snakes), 3D snake (72 sphere segments,
head with jaw, fangs, tongue, brows, wink, tear, blush), gotis, dice, steel almirah, game box (Devanagari lid), room.
Kids/teens: Human rig (new looks: orange-shirt boy, pink-frock girl with bindi; teens in grey shirt / purple top).
Fast mode render (no shadow maps).
