# Style analysis: yt-ref-1208

Made by `tools/analyze_style.py`. Numbers are measured; read them with the contact sheet.

## Summary

- **duration**: 27.86
- **size**: 720x1280
- **fps**: 30.0
- **shots**: 12
- **cuts_per_min**: 23.7
- **shot_len**: {'mean': 2.31, 'median': 1.93, 'min': 0.9, 'max': 5.6}
- **first_3s_cuts**: 1
- **tempo_bpm**: 161.5
- **cuts_on_beat_pct**: 73.0
- **hits_on_cuts_pct**: 82.0
- **lufs**: -14.3
- **motion_mix**: {'handheld shake': 4, 'pan right': 1, 'pull-out': 3, 'push-in': 4}
- **scale_mix**: {'no face': 12}
- **avg**: {'brightness': 0.32, 'saturation': 0.74, 'contrast': 0.44, 'warmth': 0.02}

## Shots

| # | start | dur | scale | motion | bright | sat | warmth | palette | on-screen text |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0.0 | 2.43 | no face | push-in | 0.35 | 0.66 | 0.02 | #052231 #746044 #3c351b |  |
| 2 | 2.43 | 1.17 | no face | pull-out | 0.29 | 0.69 | 0.02 | #0c1f1e #4e4929 #9b8868 |  |
| 3 | 3.6 | 3.3 | no face | push-in | 0.33 | 0.75 | -0.04 | #060827 #63563e #bfa594 |  |
| 4 | 6.9 | 1.07 | no face | pan right | 0.29 | 0.69 | 0.03 | #0c1e1c #52492a #9b8768 |  |
| 5 | 7.97 | 4.73 | no face | handheld shake | 0.29 | 0.75 | 0.02 | #04061c #443b27 #857063 |  |
| 6 | 12.7 | 0.93 | no face | handheld shake | 0.3 | 0.68 | 0.03 | #0e1f1c #584a2c #9e886a |  |
| 7 | 13.63 | 2.7 | no face | push-in | 0.34 | 0.75 | 0.03 | #03031d #4f4834 #8e7151 |  |
| 8 | 16.33 | 1.43 | no face | pull-out | 0.3 | 0.68 | 0.03 | #0e1f1c #584b2c #9f896b |  |
| 9 | 17.77 | 2.47 | no face | pull-out | 0.38 | 0.8 | 0.07 | #02011a #bb0308 #444232 |  |
| 10 | 20.23 | 0.9 | no face | handheld shake | 0.29 | 0.68 | 0.03 | #0d1f1c #56492b #9e886b |  |
| 11 | 21.13 | 1.03 | no face | handheld shake | 0.39 | 0.83 | 0.06 | #04031f #c20303 #66543f |  |
| 12 | 22.17 | 5.6 | no face | push-in | 0.26 | 0.87 | -0.11 | #010019 #080238 #c0c9e5 |  |

## Audio

- tempo: 161.5 bpm, loudness: -14.3 LUFS
- sudden hits (likely SFX or drum hits): [0.09, 0.79, 1.28, 1.7, 1.95, 2.39, 2.74, 3.07, 3.69, 4.3, 4.83, 5.25, 5.57, 5.94, 6.59, 6.97, 7.43, 7.99, 8.57, 8.94, 9.22, 9.5, 9.73, 10.1, 10.66, 11.24, 11.56, 11.89, 12.42, 12.65, 13.05, 13.56, 14.05, 14.3, 14.79, 15.19, 15.39, 15.6, 16.0, 16.32]
- silences: []

## Speech

इन्दिया में सबसे जादा कालि कूं देता है नूमपर पाज है राज़स फ exhaustion जःाहा फता विच्डी सी बाच बोली जाती है क्याटे नाब पे है भिहार जाहा शबँन्ती सी बाच बोली जाती है वही उतर प्रदेश जो तीसरे पर है यहाँ भी आक्डा सेम है, 74 % नमबर दो पर है, पंजाब यहाँ, 78 % और पहले पर है, दिल्ली जिसने सब को पीचे चोड़ दिया यहाँ 20 % फोमल नंगविज और 80 % गाली होती है

## How to use this

- Match the pacing: aim for the same cuts per minute and median shot length; keep the first-3-seconds cut count for the hook.
- If cuts_on_beat_pct is high, cut on beats (use the beat list in style.json).
- Reuse the motion mix (e.g. mostly push-ins) and the scale mix (close-ups vs wides).
- Match the colour: brightness/saturation/warmth averages and the palettes.
- Copy the text placement (y position, size) from the on-screen text rows, not the words.
