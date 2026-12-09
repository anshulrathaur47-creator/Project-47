# Fact by Anshul: India's Top 10 poorest districts (NITI Aayog National MPI)

Inputs: `input/vo.mp3` (85.45 s Hinglish VO) and `input/script.txt` (also in `references/`).
Output: `exports/2026-12-09_poor-districts_v1.mp4`, 2K vertical (1440x2560), 30 fps, about 86 s, -14 LUFS.

## Idea
The style is the 3D map-ranking engine from the literate and richest states reels, now working at district level.
For every rank the camera does one dive:

1. India wide view, with a "NO.XX" card and a blinking red light beacon on the district.
2. The parent state, with a cyan neon outline, a faint grid of its district borders and the state name in big text.
3. The district itself:
   - a glossy red 3D slab with a neon outline and red ring waves on the ground
   - the district name, with the state name shrinking into a subtitle under it
   - a red % count-up
   - a 10-person meter that fills red, with "HAR 100 MEIN SE N LOG GAREEB" under it

Districts already shown stay as dark red slabs with a small "NO.XX" chip when they are in view.
That happens for Meghalaya (R10/R3/R2) and for Shravasti next to Bahraich.

## Scene plan (Whisper + silencedetect timings)

| Time (s) | What happens |
|---|---|
| 0–4.3 | Hook. Bihar blinks red, "SABSE GAREEB DISTRICT / BIHAR MEIN?", then "GALAT!" with a red X (3.84). |
| 4.5–14.85 | Intro. The host rises with the "FACT BY ANSHUL" card. At 6.4 the source card reads "SOURCE: NITI AAYOG / National Multidimensional Poverty Index". At 11.0 the title "TOP 10 / SABSE GAREEB / DISTRICTS" appears and 10 red beacons pop across India. |
| 15.05–78.6 | Ranks 10 → 1. Each rank has tCard, tState, tName, tNum and tLock in `public/plan.json`. |
| 78.65–86 | Outro. Camera pulls back to all of India. Red beacons fade, India's border and fill turn green. "ACHHI KHABAR" appears, then a "13.5 CRORE+" count-up, "LOG GAREEBI SE BAHAR NIKLE" and rising green arrows, with the host proud. |

Extra beats on three ranks:
- R7 shows "= JHABUA KE BARABAR".
- R2 shows "PHIR SE MEGHALAYA!".
- R1 (Bahraich) gets "SABSE GAREEB DISTRICT", a pulsing red alarm vignette, a heartbeat SFX and a bigger hit.

## Data and build
1. `tools/prep_map.py` builds the state shapes and India outline.
   Sources: datameet + geohacker state geojson. Raw files go in `assets/images/maps/`, which is not committed.
2. `tools/prep_districts.py` adds the 10 district polygons and a district grid for each parent state.
   Source: `INDIA_DISTRICTS_datta07.geojson`. Shravasti is spelled SHRAWASTI there.
3. `tools/prep_tex.py` builds the NASA GIBS ground textures:
   - Blue Marble colour, which tops out at level 7 (level 8 tiles don't exist and come back black)
   - ASTER relief, level 10–11 for districts
   - patches for each parent state and each district
4. Render: `bash tools/render2k.sh 2580`, then `python3 tools/mix.py`, then concat and mux.

## Fact check (open)
The figures follow the user's script, and the VO is already recorded.

Factly's summary of NITI MPI 2023 (NFHS-5 data) lists six districts above 50% poor:
- Bahraich
- West Khasi Hills
- West Jaintia Hills
- Araria
- Purnia
- Supaul

Purnia and Supaul (both Bihar) are missing from the script. So ranks 5–10 may differ from the official list, and the user was told.
Sources:
- https://www.niti.gov.in/sites/default/files/2023-08/India-National-Multidimentional-Poverty-Index-2023.pdf
- https://factly.in/data-huge-variation-in-multidimensionally-poor-population-across-indias-districts-from-0-in-ernakulam-to-55-in-bahraich

The timing is Whisper-estimated and fine-tuned with silencedetect.

## v1 delivered
`exports/2026-12-09_poor-districts_v1.mp4`
- 1440x2560, 30 fps, 86.0 s
- 89 MB (crf 19, maxrate 8M)
- -14.0 LUFS, peak -0.8 dBFS
- 168 SFX cues over the masti 120 bpm bed
