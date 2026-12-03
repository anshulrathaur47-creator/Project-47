# GPS kaise kaam karta hai (3D explainer, Hindi VO)

- **Ask:** "How GPS system works detailed banana, tagda, Hindi voiceover ke saath".
- **Voice:** script in `lines.json` (16 lines, facts checked: ~31 satellites at ~20,200 km in 6 planes at 55°, atomic clocks, light speed, distance = speed × time, trilateration with a 4th satellite for the receiver clock, relativity +38 µs/day, ~10 km/day error if uncorrected, satellite clocks set slightly slow, smartphone accuracy ~5 m, receive-only). Kokoro `hm_omega` at speed 1.16 → `vo.wav` / `vo.mp3` (102 s), line times in `vo_lines.json`. Whisper check reads it cleanly.
- **Visuals (Remotion + three.js):** real Earth (three.js example textures from NASA imagery: day, normal, clouds, night lights) with an atmosphere glow and stars; the constellation with orbit rings; one satellite close-up; signal waves and a light-speed pulse to India; trilateration spheres → white circle → two points (green on Earth, red in space) → 4th satellite; a bent space-time grid for relativity. 2D graphics: phone map (no internet), GPS title, km / satellite counters, atomic clock ticking nanoseconds, signal data chips, 3,00,000 km/s, the formula, labels per trilateration step, clock fix, relativity clocks +38 µs, drifting blue dot (10 km/day) then "घड़ी पहले से धीमी", ±5 m accuracy circle, receive-only phone with incoming signals, follow card. Bold Devanagari captions with yellow key words.
- Textures load through `delayRender` and an extra `advance()` so the first frame of every render tab has the Earth.
- **Export:** `exports/2026-12-03_gps-explainer_v1.mp4`.

## v2: story version (2026-12-03)
- User: "story type ka banana like tum travel kar rahe Google Map se, phir internally kaise kaam karta… quasar bagera, har cheez ki detailing, Hinglish caption, professional transition, theme, template tagda".
- Story: Rahul drives through the Manali mountains at 10 pm; Google Maps says "500 m baayein"; the network drops but the blue dot keeps moving; he wonders how → camera tilts to the sky → 9 chapters of how it works → he reaches a cottage and looks up at the satellites.
- Script `lines_v2.json` (24 lines; extra facts: orbits twice a day, nanosecond clocks, signal = PRN code + ephemeris + time, ~70 ms travel, Earth's wobble measured by VLBI radio telescopes watching quasars, ground control uploads, ionospheric delay, multipath, NavIC/Galileo/GLONASS, A-GPS, offline map data). Voice `v2/vo.wav` (Kokoro hm_omega 1.18, 164 s). `public/audio.mp3` = VO + lofi bed + whooshes/whips on transitions, -14 LUFS.
- Comp `GPSStory` (`src/GPSStory.tsx`, shared pieces in `src/gpsParts.tsx`): night mountain road with a car and headlights, car interior with Rahul and the phone, space (Earth, constellation, trilateration, relativity grid, wobbling axis, control-station uplinks, ionosphere shell, 4 GNSS constellations with NavIC over India), an observatory (radio dishes + quasar with disk and jets), a city canyon (multipath), the cottage. Chapter cards (9) with a top progress bar and chapter tag, zoom-through transitions at chapters and whip-pans inside, cinematic bars on the story parts, Hinglish captions with yellow marker key words.
- Export `exports/2026-12-03_gps-story_v1.mp4`.

## v2-user-voice (2026-12-03)
- The user recorded their own voice-over from `gps_voiceover_script.txt`: `user_vo.mp3` (164.3 s). Whisper word times gave new line starts (`LS`) and lengths (`LD`); chapters, whips, car path and chips now follow `LS`. Captions changed where the wording differs (line 13 "Einstein ke siddhaant ke hisaab se", line 18 "signal ko takra kar waapas bhej deti hain", line 19 "Russia ka system"). `public/audio.mp3` remixed: user VO + lofi bed + whooshes, -14 LUFS.
- Export `exports/2026-12-03_gps-story_v2.mp4`.

## YouTube documentary version (2026-12-03)
- User: "isko YouTube style video mein banao, like documentary".
- Comp `GPSDoc` (`src/GPSDoc.tsx`, 1920×1080, 5147 frames = VO 165.55 s + 6 s end screen): same user voice and 3D scenes (`Scene` from GPSStory, rendered at 16:9), cinematic grade with teal-orange and film grain, letterbox on the story parts, the film title "GPS · aasmaan se aati location" after the cold open, serif (Playfair italic) chapter cards and a small chapter tag, lower-thirds for facts, phone on the right, subtitles at the bottom, dip-to-black at chapters, and an end screen with two video slots + Subscribe for YouTube's end-screen elements.
- Audio `public/audio_doc.mp3`: user VO + lofi bed (fades over the end screen) + soft whooshes on chapters. finish: swap it in for `public/audio.mp3`, then restore.
- Export `exports/2026-12-03_gps-documentary-16x9_v1.mp4`.
