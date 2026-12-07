# Bandar aur do billi behenein — 3D story reel (2026-12-07)

**Input:** `input/narration.mp3` (91 s, reel DgjdcTApIs-) and `input/story.txt`. Timing from Whisper plus small re-run windows (estimated).
The audio has extra lines at the end that are not in the txt (zameen-paise, "ye reel bhejo"); they are in the subtitles too.

## Beats and grades
- 0–5.8 sepia: the classic fable, monkey with the taraazu, cats crying. Then ◀◀ rewind.
- 5.8–12.5: the sisters sit back to back, ? marks.
- 12.5–20.2 warm memory: kittens split a roti, give half; sleep curled together with a heart.
- 20.2–27.2: grown up, chhoti side-eyes; badi's piece is always smaller.
- 27.2–35.5: a glowing roti found, split in half, chhoti shouts, badi's heart breaks (tear, broken-heart sign).
- 35.5–43.9: back to back, hungry; "hisaab" signs (½ ≠ ½ ?).
- 43.9–49.7: monkey jumps off the wall, weighs and eats both halves on the taraazu, leaps away.
- 49.7–60.6 night (diya): badi brings a small piece, offers half, chhoti cries, hug with a heart.
- 60.6–64.3 sepia callback; 64.3–70.6 sunset sharing; 70.6–73.6 kittens at one thaali;
  73.6–78.6 grey: they walk apart; 78.6–92.6 they come back and hug, camera rises.

## Look
- New code-made cat model `src/Cat.tsx` (our own design): orange tabby elder sister with a blue scarf, grey-white younger sister with a pink bow, kitten versions with big heads.
- Roti and brass taraazu props, village courtyard (mud wall, door, pots, chulha, charpai, neem). Monkey from the shared kit.
- Fast mode (no shadow maps, blob shadows). Subtitles: narration only, Devanagari. Handle @anshul_rathaur47.
