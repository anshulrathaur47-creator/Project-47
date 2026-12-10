# Fact by Anshul: Top 10 MLAs with the lowest assets (2026-12-10)

- Input: script `references/2026-12-10_fact-by-anshul-poor-mlas_script.txt`, VO `assets/music/poor_mlas_vo.mp3` (104.15 s), copied to `public/vo.mp3`.
- Engine: copy of `projects/2026-12-09-poor-districts` 3D map, changed to state level.
  - Each rank: NO.XX card on India -> state neon outline + district grid -> red state slab, MLA name, party as text only (no logos/photos), rupee count-up (Indian commas) and an assets meter against the No.10 value (Rs 70,000).
  - Repeat states: "PHIR SE WEST BENGAL!" (No.5), "PUNJAB KE HI!" (No.2). No.1 gets the alarm + "SABSE KAM SAMPATTI".
  - Hook: West Bengal slab, "EK VIDHAYAK KI KUL SAMPATTI ?" -> "SIRF Rs 1,700". Intro: host + FACT BY ANSHUL, ADR source card, title.
  - Outro: "YAAD RAKHNA" recap list of all 10 + disclaimer (figures from the MLAs' own affidavits, ADR analysis 2025).
- Timings: Whisper (`--lang hi --no-vad`) plus window passes at 37.4 s and 45.2 s for the R8/R7 amounts. Estimated, not hand-checked.
- Data: `public/plan.json`. Textures: `python3 tools/prep_tex.py --patches-only` (new: WB, Tripura, J&K, Punjab). District grids: `python3 tools/prep_districts.py`.
- Render: `bash tools/render2k.sh 3138` (1440x2560), mix `python3 tools/mix.py`, concat + mux to `exports/2026-12-10_poor-mlas_v1.mp4`.
- Fact check: matches ADR March 2025 analysis as reported by India TV. ADR's own list in some reports has Makaranda Muduli (Odisha, Rs 15,000) and Mangal Kalindi (Jharkhand, Rs 30,000) instead of Sada; No.1 Nirmal Kumar Dhara (Rs 1,700) is the same everywhere.
