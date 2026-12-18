# Jamshedpur truck fire — news short for The Media Times .live (2026-12-07)

**Ask:** "Research krke aur acche se ek news format ki reel shorts bana do the media times.live" — 17 WhatsApp clips, a voice-over note, the script and the channel logo.
**Output:** `exports/2026-12-07_jamshedpur-truck-fire_v1.mp4` — 1080×1920, 30 fps, 52.3 s, 29.7 MB. Build: `python3 make_news.py` (`--frames a,b,c` for preview stills).

## Facts
- From the user's script/voice note (their ground report): 6 trucks burned, 1 dead, 4 injured; the vehicles were said to be standing abandoned, yet people were sleeping inside.
- From research (used on the facts card and ticker, worded as "reported"):
  - Place: Mango Transport Nagar, Mango–Dimna road, Ulidih police station area (Photon News, Udit Vani).
  - Time: Monday 7 Dec 2026, around 7 pm (Photon News; PTI says "Monday evening").
  - The dead man was a truck helper sleeping inside a vehicle; not yet identified (PTI via ThePrint).
  - About six fire tenders put the fire out within an hour; police suspect a short circuit (PTI).
- Other outlets differ: PTI says at least 4 trucks, Photon 4–5, Udit Vani about half a dozen; none of them mention the 4 injured. The user's numbers are used.

## Footage
- 0042, 0049: cabin in flames · 0048: row of burning trucks · 0043: fire tender + crowd · 0044: crowd and fire · 0051: wide flames
- 0046: police jeeps · 0047: smoke, crowd · 0041: smoke, blue lights · 0055/0054/0053: burnt and parked trucks (vertical) · 0037: walking into the yard (vertical)
- 0038: the reporter (red mic) with a man at the spot; byte 12.7–20.9 s: "हो सकता है किसी ने बीड़ी-सिगरेट पीकर फेंक दी हो… या फिर शॉर्ट सर्किट भी हो सकता है" (read from a noisy recording).
- Not used: 0045 (officer) and 0050 (witness) show another channel's "Daily News" mic; 0036 is 0.5 s.

## Edit
Logo sting → voice-over over fire shots with gold-keyword captions, BREAKING label, lower thirds → "अंदर कौन सो रहा था?" punch → ground-report shot → byte → two question cards → facts card ("अब तक क्या पता है") → summary (1 मौत · 4 घायल · 6 ट्रक खाक, कई सवाल, The Media Times की ग्राउंड रिपोर्ट) → logo end card with "फॉलो करें".
Cuts: flash, whip-pan with motion blur, hard cuts, a dip into the byte and the end card. Audio: cleaned voice note, nat sound, byte, a code-made low tension bed (drone + 84 bpm pulse), shutter/boom/whip/click SFX, -14 LUFS target.
English text (The Media Times, LIVE) uses Noto Sans because the Devanagari font has no Latin letters.

## v2 (2026-12-07): witness and police added, other channel's mic blurred
- User asked to blur the other channel's ("Daily News") mic or credit it. Chose blur.
- Added 0050 witness byte twice (0.0–2.6 s "एक गाड़ी में पहले आग लगी थी"; 59.4–65.7 s "जैसे ही ख़बर मिली, सबने अपनी-अपनी गाड़ी निकाली"), lower third "प्रत्यक्षदर्शी / मौके पर मौजूद युवक".
- Added 0045 police officer cutaway (2–5 s, nat sound only, speech unclear), lower third "पुलिस मौके पर पहुंची / मामले की जांच शुरू".
- `MicBlur` in make_news.py: finds the red foam ball per frame (strict red hue, lower half of the panel), smooths the box, pixelates + blurs from the ball top to the bottom edge (covers the flag). Shots opt in with `blur=True`.
- BYTE_LINES is now per clip. Length 64.2 s. Export: `exports/2026-12-07_jamshedpur-truck-fire_v2.mp4`.

## v3 (2026-12-07): interview cut, very little text, sad music
- User sent a new clip `VID-20261207-WA0057.mp4` (131 s): The Media Times reporter (own red mic, no blur needed) interviewing a man at the yard. Asked: keep mostly the interview, little text on screen, simple, add sad background music.
- Script: `make_interview.py` (a copy of make_news.py with changes). Structure: logo sting → voice-over intro over the fire shots (same 10 shots as v1/v2) → interview 0057 from 1.3 s to 130.0 s with continuous audio → logo end card. 154.7 s.
- Interview picture cuts between a full-width wide (both people) and a tighter shot on the man, every 10–18 s at low-energy points; audio runs unbroken.
- Text: logo bug, place/date tag, "The Media Times ग्राउंड रिपोर्ट" on the walk-in, one lower third "मौके पर मौजूद व्यक्ति / The Media Times से बातचीत" (5 s). No ticker, no VO captions, no cards, no interview subtitles (Whisper output on this noisy clip was unusable).
- Music: `assets/music/generated/sad-piano-70bpm.mp3` looped with crossfades, ducked under speech.
- Export: `exports/2026-12-07_jamshedpur-truck-fire_v3.mp4` (154.7 s, 73 MB).
- v2's other bytes (0038, 0050, 0045) and question/facts cards are left out of this cut.
