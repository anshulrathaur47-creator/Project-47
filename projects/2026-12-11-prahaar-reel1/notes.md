# Prahaar (Netflix) promo reel 1: 26/11 ki asli ladaai courtroom mein, 2026-12-11

- Input: script `references/2026-12-11_netflix-prahaar-reel1_script.txt`, VO `assets/music/prahaar_reel1_vo.mp3` (64.5 s).
- Engine `src/Prahaar.tsx` (Remotion + three.js, 1440x2560): night skyline + candle memorial (generic domed hotel and arch, no real facades),
  flying newspapers with own generic headlines, case-file desk (Kasab folder with ZINDA PAKDA / ATOOT SABOOT stamps, globe),
  12 site folders that merge into one chargesheet with red strings, evidence board (gawah, tasveer, technical), courtroom gavel, film-reel ending.
- Title card uses own typography: "FILM PRAHAAR / NOW STREAMING ON NETFLIX" (no Netflix logo, poster, stills or actor likeness).
- Timing: Whisper + window passes for 0-18.6 s and 28.4-32.8 s (main pass skipped them). Estimated.
- Audio `python3 tools/mix.py`: VO, sad piano 0.11, synth drone, stamps, wood gavel, whooshes. Render `bash tools/render2k.sh 1968`.
- Facts: Prahaar (Rajkummar Rao as Ujjwal Nikam, dir. Avinash Arun) streaming on Netflix from 11 Dec 2026. The 12 folders are the main 26/11 sites, labels are ours.

## v2: with characters (user: "Character's ke sath banao")
- Added story3d `Human` characters (src/Real.tsx copied from the kit), all generic cartoon looks, no real-person likeness:
  - candle vigil crowd (9 people in white, eyes closed, tears) at the memorial
  - police officer raising a "stop" hand at the barricade ("sadkon par nahi")
  - prosecutor (white shirt, black waistcoat, moustache) behind the case-file desk at 2.6x scale: flips files, slams the ZINDA PAKDA / ATOOT SABOOT stamps, hand-to-chin face close-up on "sabse bada sawaal", hero low-angle on the name line, arms push the 12 folders into one chargesheet
  - investigator walks in with the accused's file
  - prosecutor points at the evidence board while two witnesses walk in
  - courtroom: judge strikes the gavel, prosecutor argues, defence lawyer, witness in the box, two police guards
  - audience silhouettes watching the film reel
- New shots: 21.2-23.3 face close-up; 8.3, 18.1 and 32.6 desk shots reframed on the prosecutor.
- Export: exports/2026-12-11_prahaar-reel1_v2.mp4

## v3 (2026-12-12)
- Removed the red strike/slash over the PRAHAAR title; title is clean.
- Added an optional badge slot above the title: set `TITLE_BADGE` in `src/Prahaar.tsx` to a PNG in `public/` (e.g. the official Netflix original badge from the user's collab kit) and re-render chunk 6 only. Until then it shows "FILM".

## v4 (2026-12-12)
- Title badge: the user's Netflix "N" image (`assets/images/netflix-n-badge-src.jpg`), cut to a round PNG (`public/netflix-n-badge.png`), above the PRAHAAR title.
- Audio: VO only, as the user asked (no background music, no transition SFX), loudnorm -14 LUFS (`out/mix_vo.wav`).
