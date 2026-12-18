# Bandar Dost 3D: the monkey learns the crocodile let him live (ReelAudio-14106)

**Input:** `assets/music/ReelAudio-14106.mp3` (118.4 s Hindi narration with music), text in `references/ReelAudio-14106_hin.txt`.
- Timings come from Whisper (`--no-vad`).
- The gaps (0–15 s, 28–36 s, 44–50 s, 50–56 s, 67–75 s) were re-transcribed in short windows.
- "पर उसने एक बार भी जबड़ा नहीं खोला" was not recognised; it is placed in the 50.3–53.2 s gap.
- All timings are estimated.

**Story (a sequel to the famous monkey and crocodile tale):**
- The monkey who fooled the crocodile ("my heart is on the tree") waits three days on the jamun tree. The crocodile never comes.
- On the third day he keeps aside the sweetest jamuns, as he has for five years.
- The old turtle tells him the crocodile's wife has died. The jamun slips from his hand.
- He remembers that night: the crocodile's trembling voice, the slow turn back to the shore, and the jaw that never opened. He wasn't clever; he was spared.
- He runs to the river and shouts. Hours later the crocodile rises, eyes red.
- The monkey pats his chest and offers his real heart. The crocodile only asks for his friend back.
- At sunset the monkey rides on his back, not laughing this time, to the far bank where she sleeps, and leaves jamuns on her mound.

## Look (fast mode, as the user asked last time: no shadow maps)
- No shadow maps; soft blob shadows instead.
- **River:** a vertex-shader water plane with ripple rings, lily pads and reeds.
- **Near bank:** the jamun tree with its branch over the water, the fruit, a rock at the edge and the turtle's stone.
- **Far bank:** trees and the wife's mound with marigolds.
- **New characters:**
  - **Monkey:** golden-brown rhesus, pink face, red scarf. It gained a tear, a scarf and a fruit-in-hand option in `Real.tsx`.
  - **Crocodile:** scaly body, a swaying tail chain, scutes, teeth that show even with the jaw shut, a hinged jaw, big expressive eyes with sad brows, red-tinted whites and tears.
  - **Old turtle:** hex-pattern shell and white brows.
- **Visual sign:** a glowing red heart at his chest on "दिल सीने में ही होता है".
- **Grades:**
  - old-film sepia for the famous celebration (6.9–11.1 s and 113.1–115.9 s)
  - warm glow for the five-year jamun ritual memory
  - blue moonlit night for the river memory (and a quick insert at 56.7 s)
  - morning → noon → morning for the three days, evening for the reunion, sunset for the last ride

## Scene plan
| Time | Shot |
|---|---|
| 0–6.9 | Hook: evening, the crying monkey on the rock pats his chest, and the heart appears; the crocodile's sad eye. |
| 6.9–11.1 | Sepia: the monkey laughs and waves on the branch while the crocodile swims away; close-up laugh. |
| 11.1–22.2 | Day 1: his smile fades; a wide of the tree; the calm, empty river; he looks around. Day 2 (noon): chin in hand. |
| 22.2–28.6 | Day 3: he plucks jamuns into a pile on a leaf. Warm memory: he tosses jamuns into the crocodile's open jaws. |
| 28.6–37.6 | The turtle on its stone talks to him up on the branch. His shocked face; the jamun falls and splashes. |
| 37.6–53.2 | Night memory: mid-river under the moon; the crocodile's trembling jaw; an overhead shot as he slowly turns back; his jaw stays shut; a tear. |
| 53.2–63.8 | Realisation, eyes close and a tear; a night insert. He climbs down, runs along the bank and shouts with cupped hands. |
| 63.8–98.2 | Evening: ripples, the crocodile rises with red eyes. The monkey cries and talks, pats his chest, the heart glows, "ले ले" with open arms. The crocodile's tear; the monkey reaches for his snout. |
| 98.2–107.6 | Sunset: the ride across, his sad face, the far bank; jamuns left on the mound. |
| 107.6–120 | Sunset beside the mound. Sepia flash of the laugh on "देखा, मैंने उसे बेवकूफ बना दिया". Crane up and fade. |

## Render
Rendered in 750-frame chunks (3600 frames):

```
render_chunks2.sh <dir> Bandar3D 3600 0..4
```

The chunks are joined, `public/audio.mp3` is muxed in, and the result goes to `exports/2026-11-29_bandar-dost-3d_v1.mp4`.
