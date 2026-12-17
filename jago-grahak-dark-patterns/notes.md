# Jago Grahak Jago: Dark Patterns reel (2026-12-05)

For the MyGov "Jago Grahak Jago Reel Making Challenge 2026" (15–30 s, consumer awareness; deadline 6 Dec 2026, 11:45 PM IST).

**Input:** voice-over `input/vo.wav` (29.34 s) and the user's script `input/script.txt`.
**Outputs:**
- `exports/2026-12-05_jago-grahak-dark-patterns_v1.mp4`: contest version, **no handle/watermark**, 1080x1920, 30 fps, 29.8 s.
- `exports/2026-12-05_jago-grahak-dark-patterns_v1_insta.mp4`: same reel with @anshul_rathaur47 for Instagram.

## Decisions
- The script's person-on-camera shots can't be filmed here, so the story is told on an animated phone instead:
  a generic, unbranded bus-ticket app (no real company names or logos, no government emblems).
- The contest rules page (mygov.in) is not reachable from this server. Personal branding is often not allowed in
  such contests, so the contest version carries no handle; the Instagram version has it.
- All on-screen texts the script asks for are in: 01:59 LEFT!, ONLY 1 SEAT LEFT!, +₹199 HIDDEN FEE, DARK PATTERN,
  FAKE TIMER, HIDDEN FEES, BASKET SNEAKING, red ILLEGAL stamp, 1. Take Screenshot, 2. Call 1915 (National Consumer
  Helpline), 3. File on e-Jagriti, JAGO GRAHAK JAGO. Captions are word by word (Hinglish, key words on a yellow marker);
  the last line has no caption because the big title is the caption.
- Audio is all ours/copyright-free (`audio/make_audio.py`): a tense 120 bpm pulse for the trap, a record scratch made
  from that bed at "Ruko!", a quiet freeze, then our generated masti-upbeat track drops on "Dark Pattern". Code-made
  SFX: clock tick-tock, notification, error buzz, stamp thud, DTMF tones for 1-9-1-5, ring, success chime.

## Scenes (start s)
| Start | Scene | Visual |
|---|---|---|
| 0.0 | jtimer | Phone: push notification, red HURRY banner, 02:00 → 01:59 ring countdown; "01:59 LEFT!" sticker; red alarm edges |
| 1.65 | jseat | Close-up, other tilt: seats get booked one by one until one green seat is left; "ONLY 1 SEAT LEFT!" |
| 3.25 | jcheckout | Review & Pay: a faint "Convenience & platform fee ₹199" sneaks in, then gets caught (zoom punch); total ₹839 → ₹1,038; "+₹199 HIDDEN FEE" |
| 7.8 | jstop | Record scratch + freeze (grey checkout): STOP sign "RUKO!", "OFFER" struck out + NAHI!, fishing hook with SALE bait, glitch "DARK PATTERN" |
| 11.6 | jthree | Cards FAKE TIMER (resetting timer), HIDDEN FEES, BASKET SNEAKING (item drops into cart); red ILLEGAL stamp; "CCPA Dark Patterns Guidelines, 2023" |
| 17.85 | jshot | "AGLI BAAR...": app + website with red alerts; screenshot flash and corners; step 1 Take Screenshot |
| 21.25 | jsteps | Checklist; dialer types 1-9-1-5 with DTMF tones and calls; e-Jagriti complaint form fills and is filed |
| 26.75 | jend | 01:59 timer crossed out + MAT PHANSO!; eye opens with saffron sunrise; JAGO (saffron) GRAHAK (white) JAGO (green); 1915 / e-Jagriti chips |

## Timing
Whisper (windowed, no VAD) word times checked against silence detection. Cuts may be off by a frame or two.

## Render
`python3 audio/make_audio.py` (bed + SFX), then `python3 make.py script.json` (contest) and `python3 make.py script_insta.json`
(Instagram). `--frames 30,120` writes stills to `stills/`. `render_both.sh` does both renders.
