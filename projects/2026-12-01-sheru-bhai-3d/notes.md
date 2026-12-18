# Sheru Bhai 3D: before he was rich (reel DgagO-FhWIS)

**Input:**
- `assets/music/sheru-bhai.mp3` (74.6 s narration)
- the user's cleaned text in `references/sheru-bhai_text.txt`
- the character reference `inspirations/sheru-bhai-character.jpg`: a white-lion-headed man in a white suit with shades and a gold chain, on a golden throne

Timings come from Whisper and are estimates.

**Look:** full shadows and an emotional tone, as the user asked.
- **Kit additions:**
  - `look.lion` gives an anthropomorphic lion head: a layered mane, muzzle, eyes with lids, brows and tears.
  - `look.lion = "lioness"` gives a maneless head.
  - New look options: `mane`, `fur`, `shades`, `chain`.
- **Sheru, poor:** a torn brown kurta and a red gamchha.
- **Sheru, rich:** a white suit and jacket, gold chain, black shades.
- **Family:** Amma (lioness, saree) and Chacha (brown-maned lion).
- **Passers-by:** humans.
- **Three sets, each with shadow maps:**
  - **Golden palace:** marble floor, gold pillars, a chandelier spotlight, a lion painting, a glowing "शेरू भाई" sign, the throne.
  - **Slum lane:** shanties with tin roofs, his door with the empty plate, sacks, wires, a clothesline. It cycles through dusk, noon, gloom, night (moon plus the door bulb) and sunrise.
  - **Night room:** a barred window with moonlight bars, a swinging bare bulb that makes the shadows sway, a cot, Amma's photo, an empty plate.

**Beats:**
1. The rich Sheru on the throne, then a record-scratch freeze and ◀◀ into the past.
2. He walks the lane; empty pockets; a golden palace dream in the sky.
3. Carrying sacks at noon; he stands tall in the wind; his family walks away while he reaches out.
4. The empty plate at the door; he sits on the doorstep.
5. Night room: he cries with his head in his hands; others hurry past him in the lane; he lies awake.
6. He holds Amma's photo; at dawn he wipes his tears and makes a fist; he stumbles under a sack and gets up.
7. Alone facing the sunrise, his long shadow behind him.
8. A gold flash turns him into the rich Sheru, and the palace sign glows on "दुनिया तुम्हारा नाम ले".
9. Close-up: he takes off his shades, with a teary smile, for the CTA.

## v2 (2026-12-02)
- User: "uska face lion jaisa banana". The kit's lion head (`tools/story3d/lib/Real.tsx`, `LionHead`) was redone: a mane of ~120 soft teardrop locks that fall with gravity (top sweeps back, sides fall out and down, a forelock), a broad long nose bridge, dark nose with nostrils and a line to the mouth, white whisker pads and chin, heavy brow, cheeks, amber eyes with dark rims and pale patches, rounder ears. Same story and timing; re-rendered as `exports/2026-12-01_sheru-bhai-3d_v2.mp4`.
