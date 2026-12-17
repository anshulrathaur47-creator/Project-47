# Day 2 / 100: Manual editing vs AI editing (2026-12-05)

**Input:** voice-over `input/day2_vo.wav` (59.5 s) and script `input/day2_script.txt`.
**Output:** `exports/2026-12-05_day2-ai-editing_v1.mp4`: 1080x1920, 30 fps, 60.8 s, -14 LUFS. Handle `@learnwithanshul.ai`.

## Decisions
- The user asked for our own visuals ("Visuals khud se add Krna"). Same phone-wall look as Day 1 for the series; scenes in `src/day2.tsx`.
- Manual and AI halves use the same "board" (time counter, segmented bar, task card) in red and green, so the
  5 hours vs 15 minutes difference is visible at a glance. Our own earlier reels play as the B-roll / preview footage.

## Scenes (start s)
| Start | Scene | Visual |
|---|---|---|
| 0.0 | d2day | Calendar page DAY 01 flips to 02, "/ 100", 100 dots with 2 lit |
| 2.0 | d2vs | MANUAL (fast-spinning red clock, 5 HRS) VS AI (green clock + bolt, 15 MIN) |
| 5.8 | d2gap | "ITNA BADA FARQ?": 300 min vs 15 min bars, 20x FAST stamp, big "?" |
| 8.75 / 17.15 | d2man1 / d2man2 | Manual board, counter runs to 5:00 HRS: manual timeline drag; cutting silences one by one; typing captions; B-roll + zoom + shapes; mixer faders + SFX chips; TOTAL 5 GHANTE, battery drains, KHATAM |
| 24.6 / 33.58 | d2ai1 / d2ai2 | AI board, counter to 15 MIN: AI chip; one scan cuts all silences; noisy wave turns clean + word-by-word captions; Claude prompt + Remotion preview (zoom, title card, overlays); timeline review with ticks + polish sparkles; TOTAL 15 MINUTE |
| 42.7 | d2rule | SECRET lock opens; donut 80% AI (boring work) + 20% you (hook, storytelling); "80% AI + 20% HUMAN TOUCH" |
| 51.7 | d2cta | KAL DAY 03, 5 FREE AI TOOLS mystery cards; follow tap; comment "DAY 2" sent, hearts |

## Timing
Whisper word times in short windows (the first 2 s are estimated). Cuts may be off by a few frames.

## Render
`python3 make.py script.json [--frames 30,120]`.
