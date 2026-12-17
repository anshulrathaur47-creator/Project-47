# Fact by Anshul: Top 10 Most Literate States (map-ranking short)

The format is copied from the reference short `inspirations/2026-12-08_yt-reference.mp4`; the breakdown is in `references/analysis/yt-ref-1208/breakdown.md`.
- VO: `input/vo.mp3` (73 s)
- Script: `input/script.txt`
- Source cited in the VO: PLFS (Government of India)

## Look
- **Map:** NASA Blue Marble satellite map. India is tinted navy, with a neon-blue glowing border drawn from the official India outline (DataMeet `india-composite`, CC BY 4.0, which includes J&K and Ladakh).
- **Rank cards:** "NO.XX" in Anton on the wide map. The next state blinks red, and earlier states stay dark red.
- **Each state:** a fast zoom with motion blur lands on a red, lifted state (white outline, drop shadow). The state name and a rank chip sit at the top. Our own 3D character rises out of the state and holds up a book when the green % locks.
- **Special beats:**
  - Kerala twist in the hook: "KERALA = NO.1 ?" turns into "GALAT!" with a red ✕.
  - Kerala at No.3 starts as a black silhouette with "?", then a hit reveals it.
  - Mizoram at No.1 gets confetti.
  - The outro shows the 6 North-East states lighting up, "6 / 10", and the 6 characters.
- **Characters:** made in code with the story3d kit (`src/Busts.tsx`), with regional outfits and three poses (calm, proud, shock). They are rendered once as transparent PNGs in `public/busts/`.
- **Audio:**
  - The VO as-is
  - The CC0 masti 120 bpm bed at low volume
  - 82 SFX cues: whip, boom, whoosh, pop, ding, riser, sparkle
  - Loudness normalised to -14 LUFS

## Reuse it for the next video (template)
1. Run `python3 tools/prep_map.py` once. It downloads the raw map data if it is missing and writes `public/map.jpg` and `public/geo.json`.
2. Transcribe the VO: `python3 ~/.claude/workspace/tools/transcribe.py input/vo.mp3 --lang hi --no-vad`.
3. Edit `public/plan.json`:
   - hook, intro, outro texts
   - per rank: `state` (as in geo.json), `char`, `tCard` (about 0.45 s before the number is spoken), `tName`, `tNum`/`tLock` (count-up), `value`, `dec`
   - optional: `tReveal`/`suspense`, `winner`
4. Add or adjust characters in `CHARS` in `src/Busts.tsx`, then render them:
   `npx remotion render src/index.ts Busts out/busts --sequence --image-format=png --gl=swangle --browser-executable=$REMOTION_BROWSER`, and copy the files to `public/busts/`.
5. Preview: `bash ~/.claude/workspace/tools/story3d/scripts/stills.sh MapRank s <frames>`.
6. Render the silent video with `npx remotion render src/index.ts MapRank out/silent.mp4 --gl=swangle --muted --browser-executable=$REMOTION_BROWSER`. It takes about 4 min.
7. Run `python3 tools/mix.py`, then mux into `exports/`.

`REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`

## v2: 4K 3D version (`src/Map3D.tsx`, composition `Map3D`, 2160x3840)
Done because the user asked for "4K, Blender-style professional" quality.
- **Ground:** real three.js 3D.
  - NASA GIBS Blue Marble shaded-relief/bathymetry colour plus ASTER GDEM 30 m terrain detail (public domain), baked by `tools/prep_tex.py` (uses `tools/gibs.py`; needs host gibs.earthdata.nasa.gov).
  - 4096 px base, plus a 4096 px hi-res patch per state that fades in on zoom.
- **States:** extruded glossy red slabs with bevels, clearcoat and soft shadow maps. They rise as the camera lands. Earlier states are flattened to dark red, and the Kerala silhouette is black.
- **Characters:** live 3D (not stills). They rise from inside the slab to waist height and animate calm → proud (book up) on the % lock, with idle breathing, head motion and blinks.
- **Camera:** a tilted cinematic camera (pitch about 56° on states) with a yaw orbit drift, eased dives, motion blur from screen speed and hit shakes.
- **Look:** ACES tone mapping, fog, vignette and grain. Neon India border made from fat lines (3 additive layers).
- **Render:** `bash tools/render4k.sh 2235` writes resumable 300-frame chunks to `out/k_<n>.mp4` (about 9 min per chunk, about 70 min total). Then concat and mux `out/mix.wav`.
