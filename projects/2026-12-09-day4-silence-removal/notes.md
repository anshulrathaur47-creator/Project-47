# Day 4 / 100: remove silence and "umm-uhh" in 1 click (100 Days of AI Video Editing)

**Inputs:** script `references/2026-12-09-day4-ai-editing-short-script.txt`, voice-over `assets/music/day4-ai-editing-short-vo.wav` (47.2 s; `vo.mp3` here). Whisper word timings in `vo.words.json`.

**Style:** same as Day 3: phone-wall engine (`tools/phone-wall-reel`). New scenes in `tools/phone-wall-reel/src/day4.tsx` (registered in `scenes.tsx`); shared helpers (Header, DayBadge, Tap…) are exported from `day3.tsx`. No face footage, so the hook is a big DAY 4 /100 title.

| Start | Scene | What happens (synced to the VO) |
|---|---|---|
| 0.0 | d4hook | DAY 4 /100; a raw waveform whose silences turn red on "sannaate", "umm…/uhh…" bubbles, scissors snip on "10 second" → gaps collapse, "10 SECOND MEIN ✓" |
| 9.0 | d4why (whip) | "KYUN ZAROORI?"; phone reel shows "⏸ 0.5s" on "pause", finger swipes it away on "swipe" → "= SWIPE"; card "MANUALLY 1 HR" → struck through → "AI SE 1 CLICK" |
| 17.4 | d4capcut (flash) | CapCut on a phone: Text-based editing tab tapped, filler words highlighted, "Remove filler words" toggled ON → they vanish |
| 22.6 | d4descript (push) | Descript on a laptop: transcript with [···] gaps, "Remove word gaps" clicked → gaps collapse, 12:40 → 9:10 |
| 26.0 | d4auto (zoom) | Auto-Editor (free, open source): `auto-editor raw.mp4` typed, raw_ALTERED.mp4 written, timeline packs together, "2 SECOND ✓" |
| 32.4 | d4tip (flash) | "PRO TIP" stamp; sliders: Silence threshold → 0.3s, Padding → 50ms; warning "shab|d" clipped: "Padding nahi = shabd kat jayenge" |
| 39.3 | d4cta (whip) | KAL DAY 5: "ROUGH CUT · BINA PREMIERE PRO" (raw clips trim into a rough cut), Follow tap, comment "DAY 4" typed and sent |

- Tools are shown by name with drawn UI; no real logos.
- Captions: word-by-word Hinglish, key words on the yellow marker. Handle @anshul_rathaur47. Music `music/upbeat.mp3` at 0.05.
- Render: `python3 tools/phone-wall-reel/make.py projects/2026-12-09-day4-silence-removal/script.json` → `exports/2026-12-09_day4-silence-removal_v1.mp4`.
