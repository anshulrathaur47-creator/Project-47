# Fact by Anshul: Khan Sir ka accident kaise hua (3D reconstruction), 2026-12-11

- Input: script `references/2026-12-11_fact-by-anshul-khan-sir-accident_script.txt`, VO `assets/music/khan_sir_accident_vo.mp3` (75.9 s) -> `public/vo.mp3`.
- Engine: `src/Crash.tsx` (Remotion + three.js, 1440x2560). Everything code-built: generic white SUV with no badges, sand-laden truck with rear iron bar, toll plaza, ambulance, hospital, police car, faceless mannequins (no likeness of any real person).
- Shots (Whisper timings): hook 0-4.3, wreck teaser 4.3, intro 6.05, aerial 11.25, headlight fog 16.2, toll plaza 20.25, side 22.9, "tabhi" 27.55, truck in fog 31.25, POV reveal 35.3, crash (slow-mo from 37.4, impact 42.3), replay 43.45, bonnet buckle + windshield shatter 48.2 (shards 52.45), cut-away 54.6, ambulance 63.3, hospital 69.1, police 71.65-77.2.
- On screen at all times: "3D chitran pratikatmak hai · news reports par based". Seat positions marked as illustrative.
- Audio: `python3 tools/mix.py` (VO, sad piano bed 0.09, fog wind, engine hum, Kenney metal/glass impacts, synth siren + ECG beeps), -14 LUFS.
- Render: `bash tools/render2k.sh 2316`, stills: `bash tools/stills.sh 0.35 <frames>`.
- Fact check (news, 10 Dec 2026): crash near Sakaddi toll plaza, Arrah/Bhojpur, early hours; Fortuner hit the rear of a sand-laden truck (reportedly parked); driver also hurt; treated at ESIC Bihta, stable/out of danger. Head/eye injury appears in only one outlet; one report says Kulhariya toll plaza; one mentions an air-ambulance plan to Delhi (not corroborated). Police: no formal complaint yet, cause unconfirmed.
