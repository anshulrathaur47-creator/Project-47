# Delimitation 2026: 543 → 824 seats (Fact by Anshul)

Input: `input/vo.mp3` (94.6 s Hinglish VO) + `input/script.txt` (also in `references/fact-by-anshul-delimitation-2026_script.txt`).
User asked: "Visuals apne se banana".

## Look
Two 3D sets in one Remotion + react-three-fiber comp (`src/Seats3D.tsx`, 1440x2560, 30 fps):
- **Lok Sabha hall**: an elliptical hemicycle of instanced seats. The first 543 seats appear, then 281 new gold seats grow it to 824.
  - The outer wall only renders from inside (cut-away), so the camera can sit outside it.
  - 275 seats turn pink for the women's quota, and a red Rajya Sabha hall appears behind it for the ending.
- **India map**: NASA GIBS satellite ground, a neon state outline and extruded state towers. The blue part is the old seats, the gold part is the +50%.
  - During each state's turn, the other towers shrink and dim, so the state being talked about stands tall.
  - Telangana is split out of the old Andhra polygon by `tools/prep_seats.py`, using district boundaries.
- Overlays: Anton/Poppins type, chips, calendar, bill cards with PASSED stamps, 14 assembly clocks, a President-sign card, freeze lock + snow, state count-ups, women's 33%, share bars, a GAP chart, a balance scale, and the end card with @anshul_rathaur47.

## Beats (Whisper times)
| Time (s) | Beat | Set |
|---|---|---|
| 0–4.9 | Hook: 543 → 824? | hall |
| 4.9–7.9 | Welcome to Fact by Anshul | map + host |
| 7.9–15.8 | 3 Dec, 132nd Amendment + Delimitation (Second) Bill passed | hall |
| 15.8–24.3 | Not a law yet: needs 14 states + the President | map |
| 24.3–35.3 | PRS + GetNyay: every state +50%, share frozen till 2051 | map |
| 37.5–68.8 | UP, MH, WB, Bihar, TN, MP, KA, GJ, Raj + AP, Kerala, Delhi | map dives |
| 70.7–75.4 | ~33% seats for women | hall |
| 75.4–82.3 | Government: flat +50%, no state's share falls | map + bars |
| 82.3–91.9 | Concern: 2051 freeze → population gap | map + chart |
| 91.9–96.6 | Rajya Sabha relative balance falls? End card | LS + RS halls |

## Fact check (in the reply to the user)
- The Lok Sabha passed the 132nd Amendment Bill on 1 Dec 2026 by 363-166 (LiveLaw). The script's 3 Dec date for "Parliament passed" could not be independently confirmed.
- 824 is the projected +50% figure. The bill's cap is 850 (PRS, Bar & Bench).
- About 275 seats for women (~33%) is consistent with the reports.

## Render
- `bash tools/render2k.sh 2898` renders 300-frame chunks to `out/k_*.mp4`.
- `python3 tools/mix.py` writes `out/mix.wav`: VO + masti bed at 0.12 + ~230 SFX cues, loudness-normalised to -14 LUFS.
- Concat the chunks and mux with the mix. Export: `exports/2026-12-09_delimitation-seats_v1.mp4`.
