# Gadha ki thakan — 3D story reel (2026-12-10)

**Input:** narration `input/narration.mp3` (121.1 s, also `assets/music/gadha-namak-reel.mp3`) + story text `input/story.txt` (`references/gadha-namak-story.txt`).
**Output:** `exports/2026-12-10_gadha-thakan-3d_v1.mp4`, 1440x2560 (2K), 30 fps, 3681 frames, fast mode (no shadow maps).

## Idea
Twist retelling of the salt-donkey fable: everyone says the donkey was clever; the truth is it sat in the river out of
exhaustion, hoping the master would finally see its tiredness. The cotton load was a punishment. Moral: people at home
who silently carry the load (father with a sack, kid on the phone).

## Look and grades
- 0–6.6 s sepia "story everyone tells" (clever donkey winks, salt melts, bulb sign), flash + ◀◀ rewind into the truth.
- Warm memory grade 44.8–51.4 s and 63.9–68.5 s; slow-mo grade 72–79 s (cotton soaks); golden sunset moral from 104 s.
- Lights per section: noon / sun (heat tint + sun sign) / rain (SVG rain + umbrella merchant) / eve / morning / sunset.

## Cast (new looks this reel)
- Donkey (`src/Donkey.tsx`): grey fur, red saddle blanket with gold stripes, long ears, big eyes with lids, brows, tears, sweat, sparkle.
  `Sacks` = salt / cotton / grain with Devanagari labels (नमक, रूई), dissolve (salt) and soak (cotton) states.
- Merchant: mustard kurta, maroon vest, red turban, moustache. Villagers: blue kurta man, orange-saree woman, bald old man.
- Papa: worn blue shirt, stubble, torn chappals, carries a sack on his head. Beta: kid in orange shirt with a glowing phone.

## Signs for key words
bulb (chalaak), ? (kyun, kya padi), ₹ coins (karobaar), sun (dhoop), rain (baarish), crossed-out Zz (aaram nahi),
feather (halka), red ! over merchant (samajh gaya), thought bubble with heart from the donkey (malik samjhe),
sparkles (khush), heart (dikhai di), heart that cracks and splits (dayaluta → saza), diya blown out (umeed khatm),
eye with a slash (kisi ne nahi dekhi).

## Decisions / fixes after preview
- Pulled all donkey face close-ups back (cameras were too close, faces cut). Fixed 5 shots that looked into sacks or
  a hut wall (sokh, dekhte, bojh kam, bahaana, legs). Thought bubble now comes from the donkey (over-the-shoulder to the merchant).
- Papa now carries the sack on his head (arms steadied against the walk swing); the old shoulder pose looked like he held his head.
- Subtitles follow the AUDIO wording. Audio vs txt: the audio adds "और उनकी थकान को बहाना", and says
  "कहीं तुम्हारी ज़िंदगी आसान बनाते-बनाते किसी अपने की ज़िंदगी भारी तो नहीं हो गई?" where the txt has "Apne ki baari to nahi hogi...?".
- Timing from Whisper word timings (`assets/music/gadha-namak-reel.words.json`), estimated.

## Render
`bash ~/.claude/workspace/tools/story3d/scripts/render_chunks.sh $PWD Gadha 3681 0 1 2 3 4` then
`bash ~/.claude/workspace/tools/story3d/scripts/finish.sh projects/2026-12-10-gadha-thakan-3d 2026-12-10_gadha-thakan-3d_v1.mp4 122.7`.
