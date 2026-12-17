# Style analysis: claude-ref-1209

Made by `tools/analyze_style.py`. Numbers are measured; read them with the contact sheet.

## Summary

- **duration**: 53.2
- **size**: 720x1280
- **fps**: 30.0
- **shots**: 11
- **cuts_per_min**: 11.3
- **shot_len**: {'mean': 4.83, 'median': 3.07, 'min': 0.53, 'max': 14.57}
- **first_3s_cuts**: 0
- **tempo_bpm**: 112.3
- **cuts_on_beat_pct**: 10.0
- **hits_on_cuts_pct**: 30.0
- **lufs**: -14.7
- **motion_mix**: {'pan left': 2, 'pan right': 1, 'pull-out': 4, 'push-in': 2, 'static': 2}
- **scale_mix**: {'no face': 11}
- **avg**: {'brightness': 0.16, 'saturation': 0.1, 'contrast': 0.42, 'warmth': -0.0}

## Shots

| # | start | dur | scale | motion | bright | sat | warmth | palette | on-screen text |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0 | 3.07 | no face | static | 0.13 | 0.21 | -0.01 | #010101 #1e2227 #214442 |  |
| 2 | 3.07 | 4.37 | no face | pull-out | 0.01 | 0.1 | -0.0 | #000000 #09060d #0f2138 |  |
| 3 | 7.43 | 12.23 | no face | pull-out | 0.04 | 0.08 | -0.02 | #000000 #17161c #375ebf |  |
| 4 | 19.67 | 0.53 | no face | push-in | 0.29 | 0.12 | -0.04 | #000000 #b2e3fc #6690a5 |  |
| 5 | 20.2 | 0.53 | no face | push-in | 0.29 | 0.26 | 0.11 | #000000 #fd4c41 #2b0c0b |  |
| 6 | 20.73 | 1.0 | no face | pan right | 0.3 | 0.08 | -0.05 | #000000 #e0baf5 #bbe9e1 |  |
| 7 | 21.73 | 2.73 | no face | pull-out | 0.01 | 0.03 | -0.0 | #000000 #131218 #0a090c |  |
| 8 | 24.47 | 6.4 | no face | pan left | 0.02 | 0.21 | -0.01 | #000000 #04080c #0f2829 |  |
| 9 | 30.87 | 14.57 | no face | pan left | 0.31 | 0.02 | -0.02 | #000000 #f8f7fd #e5e9fc |  |
| 10 | 45.43 | 6.63 | no face | pull-out | 0.32 | 0.0 | 0.0 | #000000 #fefefe #ec5e63 |  |
| 11 | 52.07 | 1.03 | no face | static | 0.0 | 0.0 | 0.0 | #000000 #000000 #000000 |  |

## Audio

- tempo: 112.3 bpm, loudness: -14.7 LUFS
- sudden hits (likely SFX or drum hits): [0.12, 3.16, 9.13, 9.4, 9.66, 9.91, 10.29, 10.73, 11.12, 11.52, 11.8, 12.05, 12.33, 12.59, 12.86, 13.65, 13.91, 14.19, 14.7, 14.98, 15.39, 15.77, 16.04, 16.3, 16.58, 16.83, 17.11, 17.53, 18.69, 20.02, 21.08, 21.36, 22.04, 23.08, 23.89, 24.15, 24.8, 25.08, 25.33, 25.59]
- silences: [[2.55, 3.13], [5.5, 6.2], [41.96, 42.63]]

## Speech

ज माज्टीन मेंफिलाल गी खळाुस की सब आखा मैंगा। वो और स्ति मैंगा मैंग ही आखा। आखा, बहुत विजीद मैंवें की की सब आएगा। मैंगी विजीग जा� annoying जाखा गी थे जाखा। एक स्भी बहुत वेँ चाखा और वो तहुप,

## How to use this

- Match the pacing: aim for the same cuts per minute and median shot length; keep the first-3-seconds cut count for the hook.
- If cuts_on_beat_pct is high, cut on beats (use the beat list in style.json).
- Reuse the motion mix (e.g. mostly push-ins) and the scale mix (close-ups vs wides).
- Match the colour: brightness/saturation/warmth averages and the palettes.
- Copy the text placement (y position, size) from the on-screen text rows, not the words.
