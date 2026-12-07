# Reverse engineering: "India me sabse zyada gaali kaun deta hai" (map ranking short)

Source: `inspirations/2026-12-08_yt-reference.mp4`. It is 27.9 s long, 720x1280, and the watermark is @mapistic.

## Format
- **Hook (0–2.4 s):** a satellite map of Asia with India filled dark blue and a glowing neon-blue border. A host cut-out pops up from inside India and asks the question.
- **Countdown NO.05 → NO.01:** each state gets about 3.5–5 s.
  1. **Card (~1 s):** zoom out to the India map with "NO.0X" in big white condensed bold type (Anton / Bebas style, drop shadow). The state blinks red.
  2. **Zoom-in (~0.5 s):** the camera dives into the state with motion blur. The state is filled flat red (#c20303) with a thin white outline and a soft dark drop shadow, so it looks lifted off the map.
  3. **Character (~2–3 s):** a cut-out person in regional dress (pagdi, gamchha, turban) rises from behind the state's lower edge, angry, pointing at the camera, with a slight handheld shake.
  4. **Number:** a green % (#3dff3d, black outline) counts up from 0 to the final value in about 1 s.
- **Twist at No.1 (Delhi):** the state is shown alone on dark blue. First a calm person appears with "20% formal language", then a hard cut to an angry person with "80% gaali".
- **Ending:** the reel loops straight back to the start (no CTA).

## Numbers
- 12 shots, 23.7 cuts/min, median shot 1.9 s
- 73% of cuts are on the beat (161 bpm track)
- Loudness -14 LUFS
- Fast Hindi voice-over over an energetic beat
- Every card has a whoosh/boom, and every character pop has a hit

## Look
- Background is a real satellite map: earth tones plus a dark blue sea.
- The country is a deep navy mask with a neon-blue outer glow.
- Selected state: red fill, white stroke, drop shadow.
- Text is only the rank card and the % (no subtitles).

## How we rebuild it (all in code, our own assets)
- **Engine:** Remotion.
  - Satellite basemap image (NASA Blue Marble, public domain).
  - India and state boundaries from GeoJSON, drawn as SVG paths.
  - Camera = a CSS scale/translate on the map group with motion blur.
- **Characters:** our own (cartoon/3D/AI-made, with permission), never real people's photos. The cut-out is masked by the state's shape.
- **Data:** use real, sourced numbers. The reference's figures look made up. Show the source in a small line or in the pinned comment.
- **Script:** hook question, 5 → 1 with one line each, a twist at No.1, and a loop back to the hook.
