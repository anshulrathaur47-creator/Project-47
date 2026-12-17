# Kidney kaise kaam karti hai — 3D explainer (Zack D. Films style)

Request: `/zach-3d-films how the human kidney work` (2026-12-10).
Engine: the zach-d-films three.js kit (copied here; `node_modules` links to the kit's).

## Format
- 9:16, rendered 720x1280 in headless Chromium (swiftshader), scaled to 1080x1920, 30 fps, ~63.7 s.
- Hindi narration: Kokoro TTS voice `hm_omega`, speed 1.2 (`tools/tts_hi.py`).
- Captions: 1–3 word Devanagari chunks, white bold (Noto Sans Devanagari), timed by spoken length inside each
  line (`tools/captions_hi.py` -> `src/timing.js`). Whisper check of the VO is in `audio/vo.*`.
- Handle @anshul_rathaur47 top-right.

## Beats (hook -> misconception -> "but" -> mechanism -> payoff)
1. X-ray man, kidneys go grey: "dono kidney band ho jaayein..."
2. Toxic blood in a vessel: "khoon zehreela hone lagega"
3. Misconception: kidney = just a pee tap (faucet drips into a beaker)
4. Dip to black + boom — "lekin asal mein" kidney is a filter plant (giant cut kidney, tiny man)
5. Heart -> aorta, 1/5 of the blood goes to the kidneys
6. Cut kidney, ~10 lakh nephrons, camera dives in
7. Glomerulus knot inside the capsule
8. Sieve: red blood cells bounce back
9. Sieve: water, salt, sugar, urea pass through
10. Tubule: sugar and most water go back into the blood
11. X-ray: waste -> ureters -> bladder fills
12. Bathtub fills: 180 L/day filtered
13. Man holds a 1.5 L jug: urine
14. Tub water arcs back into the man: ~99% back
15. X-ray thumbs up: kidneys clean the blood day and night

## Facts used (textbook physiology)
- Kidneys get ~20–25% of cardiac output (said as "lagbhag paanchva hissa").
- ~1 million nephrons per kidney ("karib 10 lakh").
- GFR ~125 mL/min ≈ 180 L/day filtered.
- Urine ~1–2 L/day ("dedh litre ke aaspaas").
- So ~99% of the filtrate is reabsorbed.
- RBCs and big proteins stay in the blood; water, salts, glucose, urea pass the filter;
  glucose is almost fully reabsorbed in the proximal tubule.

## Audio
`tools/mix.py` -> `audio/mix.wav`: VO + varied transition whooshes on every cut, boom on the dip to black,
heartbeat, drips, pops, water pours, riser + ding on "99%", lofi bed at -21 dB ducked under the voice.
Final mux applies loudnorm -14 LUFS.

## Render
`bash parts/run.sh` renders 4 chunks in parallel (~1 s/frame each) and concatenates to `silent.mp4`.
Stills: `GL=swiftshader node render.mjs stills 1.6,9,27.5 stills`.
