# Day 3 / 100: 5 free AI editing tools (100 Days of AI Video Editing)

**Inputs:** script `references/2026-12-07-day3-ai-editing-short-script.txt`, voice-over `assets/music/day3-ai-editing-short-vo.wav` (64.0 s; `vo.mp3` here). Whisper word timings in `vo.words.json` (some stretches skipped by Whisper; line times there come from pauses in the audio).

**Style:** phone-wall engine (`tools/phone-wall-reel`), the look the user liked for faceless AI/tool reels. No face footage was sent, so the script's "punch-in on face" became a big DAY 3 / 100 title. New scenes for this episode in `tools/phone-wall-reel/src/day3.tsx` (registered in `scenes.tsx`):

| Start | Scene | What happens |
|---|---|---|
| 0.0 | d3hook | DAY 3 /100 slams in, "BUDGET = ₹0" stamp, 5 hidden tool cards with "?", "SAVE KAR LO" |
| 8.5 | d3adobe (flash) | browser card podcast.adobe.com/enhance, noisy red waveform → toggle ON at "1 click" → clean blue waveform |
| 18.2 | d3capcut (whip) | phone: auto captions pop, background-removal sweep, templates; feature list with ticks |
| 26.9 | d3davinci (zoom) | timeline builds, "NO WATERMARK" stamp on "watermark", colour wheels grade the preview on "color grading" |
| 36.0 | d3opus (push) | link typed on "link daalo", Get clips, six vertical Shorts cards with viral scores |
| 43.9 | d3terminal (zoom) | "MERA FAVORITE" stamp, terminal runs ffmpeg + whisper, FFMPEG + WHISPER + CLAUDE glow on "Claude AI", "ASLI MAGIC" |
| 54.4 | d3cta (whip) | KAL DAY 4: 1-click silence removal (silences and "umm" fall out of a waveform), Follow tap, comment "DAY 3" typed and sent |

- Tools are shown by name with drawn UI; no real brand logos.
- Captions: phone-wall word-by-word Hinglish, key words on the yellow marker. Handle @anshul_rathaur47.
- Music: `music/upbeat.mp3` at 0.05 under the VO; transition and UI SFX from the engine.
- Background: the shared phone-wall `Bg` was made more colourful (violet→magenta gradient + a drifting cyan glow) to follow the 2026-12-04 rule.
- Render: `python3 tools/phone-wall-reel/make.py projects/2026-12-07-day3-free-ai-tools/script.json` → `exports/2026-12-07_day3-free-ai-tools_v1.mp4`.
