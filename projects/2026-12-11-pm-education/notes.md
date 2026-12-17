# Fact by Anshul — India ke Prime Ministers kahan se padhe? (2026-12-11)

Inputs: `assets/music/pm_education_vo.mp3` (VO, 99.8 s), `references/2026-12-11_fact-by-anshul-pm-education_script.txt`.

## Idea
3D "Hall of Degrees": one station per PM (14 stations along a gold timeline). Each station has a back
panel, our own parchment certificates (no emblems / logos / faces) that fly in on the spoken word,
a wooden pedestal with a gold name plate and a spinning graduation cap. Videsh padhai = blue glow.
When a newer certificate arrives the older one files away into a small pile behind the cap, so only
one is readable at a time. Intro: book stack + cap drop + "FACT BY ANSHUL" + OFFICIAL RECORDS stamp.
Outro: camera pulls back along the hall, "14 PRIME MINISTERS / 14 ALAG KAHANIYAN / FOLLOW @anshul_rathaur47".

## Tech
- Remotion + three.js, 1440x2560 (2K), 30 fps, 3057 frames. `src/PMEdu.tsx` (PMS data with Whisper times).
- Times: Whisper on the VO + windowed re-runs for gaps (33–35, 46–51, 75–80 s). Estimated, may need small nudges.
- Audio: `tools/mix.py` = VO + lofi bed + whoosh per station + pop per certificate, -14 LUFS.
- Render: `tools/render2k.sh 3057`, then concat + mux.

## Fact notes
- Script skips Lal Bahadur Shastri (Kashi Vidyapith "Shastri" degree).
- Modi's degrees shown "as per official Lok Sabha profile" (the degrees have been publicly disputed).
- Indira & Rajiv studied abroad without finishing degrees; script says "padhai / course", which is accurate.
