# Fact by Anshul: Top 10 Richest Indians + Home States (3D map ranking, 2K)

Built from the Literate States 3D engine (`../2026-12-08-literate-states`, `src/Map3D.tsx`), at 2K (1440x2560, `RES = 4/3`).
- VO: `input/vo.mp3` (78.4 s), script `input/script.txt` (also in `references/`). Source cited in the VO: Forbes India Rich List 2026 (text only, no logo).
- Timings: Whisper words (`input/vo.words.json`); the gaps Whisper skipped (Pune, Assam/Hisar, the last line) were transcribed again from clips in `out/clips/`.

## What changed vs. the template
- `public/plan.json`: per rank `name`, `tag`, `city`, `tPerson` (name spoken), `tTag`, `tName` (zoom when the city/state is spoken). No % count-up.
- Two-state ranks (`state2`, `city2`, `t2`, `label1/2`): Birla (Rajasthan roots → Mumbai base), Jindal (born Assam → family base Hisar, Haryana), Ambani (Gujarat roots → lives in Mumbai). The camera pulls out to both states, a gold slab rises for the second, and a gold arc + pins show "ROOTS ➜ BASE".
- Repeated states (Maharashtra x4, Gujarat x3, Rajasthan x2) re-light red; older ones stay dim.
- Hook: "INDIA KE TOP 10 SABSE AMEER LOG" with falling ₹ coins, then "KIS STATE SE?" with all 7 states blinking and "?" marks.
- Outro: Gujarat turns gold, two characters rise, "NO.1 GAUTAM ADANI / NO.2 MUKESH AMBANI", "TOP 2 — DONO GUJARAT SE!" + confetti.
- Characters (`src/Busts.tsx`): our own generic business characters in suits / a saree, holding gold bars in the proud pose. Not likenesses of the real people.
- `tools/prep_tex.py` now builds pair patches (`A+B`) and skips patches that exist. `tools/mix.py` cues for this video (98 SFX).
- Render: `bash tools/render2k.sh 2376` (300-frame chunks, about 3 min each), then concat + mux `out/mix.wav`.
