# 2027 "Year Loading" reel template

General end-of-2026 template. Anyone can drop in their own photos or videos, or use it as-is with the
made-in-code month scenes.

Story (the Nov–Dec 2026 trend):
- **Opener:** "Lagta hai 2026 mein maine kuch khaas kiya hi nahi...", over a calendar whose days get crossed off.
- **Months:** 12 beat-synced slots, JAN to DEC, with a "2026 LOADING… NN%" bar.
- **Grid:** a 12-tile collage with a "2026 COMPLETED" pill.
- **Reveal:** a slot-machine roll from 2026 to 2027, with confetti, "READY?" and the CTA.

- Preview: `exports/2026-12-04_2027-template_v1.mp4` (20 s, 1080×1920, 30 fps, −15.7 LUFS)
- Instagram kit (clean clips, cue sheet, Hinglish steps): `kit/README.md`
- Research and sources: `notes.md`

## Make a version

```bash
python3 make.py general.json            # preview reel -> exports/
python3 make.py general.json --stills   # key-frame sheet -> build/stills/sheet.jpg (TS=1.2,5.6 for chosen times)
python3 make.py general.json --kit      # + kit/: clean slot clips, audio, cover
```

For someone's own photos or videos, copy `general.json` and replace any slot:

```json
"opener": {"src": "my/bed-scroll.mp4", "start": 3.0},
"months": [{"src": "my/jan.jpg"}, {"src": "my/feb.mp4", "start": 12.5}, {"placeholder": true}, ...]
```

- Photos get a slow Ken Burns move.
- Videos play from `start`, cropped to 9:16.
- The opener is graded dark and desaturated, so the months "pop" on the drop.
- Other keys:
  - `lines`: the three opener lines.
  - `year_old` / `year_new`: the years.
  - `handle` and `cta`: the end card.
  - `music.bpm`: every slot length follows the beat.
    - opener: 4 beats
    - each month: 2 beats
    - grid: 4 beats
    - reveal: 8 beats

## What's inside

- **Transitions:** each month cut gets a different move, each with its own SFX.
  - JAN is a "drop": flash, punch zoom and RGB split.
  - After that: punch, whip-push, glitch, vertical swipe, flash, zoom blur, and repeat.
- **Placeholder scenes** (`Scene`), each drawn in code with its own particles:
  - JAN snowflake
  - FEB heart
  - MAR holi colours
  - APR sun
  - MAY mango
  - JUN paper plane
  - JUL rain cloud
  - AUG tiranga kite
  - SEP chai
  - OCT moon and stars
  - NOV diya with a flickering flame
  - DEC fireworks
- **Audio:**
  - Music: the CC0 120 bpm `masti-upbeat` bed. It is low-passed during the opener and opens up on the drop.
  - SFX: riser, boom, whooshes, shutter, pops, glitch, sparkle and ding, all CC0.
  - Loudness: brought to −14 LUFS and limited.
- **Fonts:** Poppins and JetBrains Mono (OFL). See `fonts/CREDITS.md`.
