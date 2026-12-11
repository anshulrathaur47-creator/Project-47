# Christmas Bash invite video (Prem & Burnie, 25 Dec 2026)

**Brief:** the user sent the invite poster (final version: venue "Hotel Dayal International, 7th Floor") and four shot ideas written as AI-video prompts (envelope with wax seal → Santa opens it → golden light, reindeer in a snowy wonderland → banquet hall, Santa waves). Asked: "apni skills ka use krke tagda sa apne hisab se".

**Approach:** made fully in code (Remotion, `src/Invite.tsx`), no paid AI video. Santa and the Christmas tree were cut out of the client's poster with rembg (u2net, `tools/models/rembg`); the hall strip is a crop of the poster. Everything else (room, frosted window, candles, envelope, wax seal "P&B", god rays, snowy hills, pine trees, garland, golden reindeer, lantern, bow, cards) is drawn with CSS/SVG.

**Format:** 1080x1920, 30 fps, 34.6 s. Cuts on the beat of the track (129 bpm, beat 0.4645 s, first beat at 0.3 s).

| Time | Scene |
|---|---|
| 0–5.9 | Dark wooden table, frosted window with snow, candles; red envelope with gold wax seal; "A special Invitation just for you"; slow push-in |
| 5.9–11.9 | Santa slides in, the seal cracks and falls in two halves, the flap opens, golden light and rays spill out, the card rises ("You're invited · Christmas Bash"), snow and gold dust swirl up |
| 11.9–19.8 | Golden burst → night wonderland (aurora, moon, snowy hills, lit pine trees, garland); three golden reindeer with glowing antlers prance; title builds: Prem & Burnie / Invite You to Their / 2026 / Christmas (written on) / BASH |
| 19.8–28.2 | Whip + light leak → "Save the Date" over the blurred hall, sharp hall window gliding, date card with bow "25th December 2026 · 7 PM ONWARDS", tree, lantern, Santa slides in and waves, "Ho Ho Ho!" |
| 28.2–34.6 | Zoom-through → Venue: Hotel Dayal International, 7th Floor, address; then the full poster flies in in a gold frame with a shine sweep and a confetti burst, "See you there! — Prem & Burnie —", fade out |

**Audio:** "Christmas Songs - Holly Jolly" by Roman Ram Lobashkov (CC BY 3.0, via Jamendo/Openverse; credit in `assets/music/CREDITS.md`), from 1.26 s for 34.6 s with fades. SFX: whooshes, sparkle, riser, boom, ding, swoosh-reverse (code-made CC0) + Kenney glass crack and bell (CC0).

**Fonts:** Great Vibes (script), Cinzel (serif), Playfair Display Italic — all OFL.

**Render:** `npx remotion render src/index.ts Invite out/raw.mp4 --browser-executable=<chromium>` then ffmpeg loudnorm → `exports/2026-12-10_christmas-invite_v1.mp4`.

No @anshul_rathaur47 handle on this one: it is a private invite for the client.

## v2 (2026-12-10) — "next level" transitions + motion graphics
User feedback on v1: "Something more interesting… transition motion graphics tagde… professional effects… itna basic nhi lgna chahiye".
Code: `src/InviteV2.tsx` (Composition `InviteV2`, reuses helpers exported from `Invite.tsx`). Same story + beat grid as v1.

Transitions
- 1→2 camera dives into the wax seal (blur + gold flash), S2 starts zoomed in on the seal and pulls back (match cut).
- 2→3 push into the card light with a hyperspace warp of gold streaks, white burst; cinematic letterbox bars retract.
- 3→4 a red glass bauble swings in on its string; the hall lives inside it and the camera dives through (circle iris).
- 4→5 3D cube rotate with a light-leak streak.
- End: venue collapses, poster reveals with an iris + 3D tilt settle + flare + confetti, fireworks.

Motion graphics / effects
- Per-letter kinetic type (3D flip, blur-rise, drop, bounce), gold shimmer sweep on script titles.
- "Christmas" and "See you there!" draw on as SVG strokes then fill gold.
- Rolling "25", clock hands spin to 7:00, ornate card frame draws on, fairy lights chase round the hall photo.
- Santa's sleigh + reindeer fly past the moon with a gold sparkle trail; BASH slams with shockwave + shake.
- Map card: route draws on, pin drops with ripples; lift counter 1→7 for "7th Floor".
- Anamorphic lens flares, shockwave rings, wax shards, camera shake, rack focus, vignette, film grain.
Export: `exports/2026-12-10_christmas-invite_v2.mp4`.

## v3 (2026-12-10) — new "pop party" theme on the user's Jingle Bells track
User: "Theme change kro yee bahut boring lg rha, ye audio use Krna" + `short-oZzkeenRbJY.mp3`
(saved as `assets/music/christmas-invite-v3-track.mp3`, `public/music3.mp3`; 21.95 s, ~112 bpm, quiet outro after 17.8 s).
Whisper word timings in `v3/track.words.json`. Code: `src/InviteV3.tsx` (Composition `InviteV3`).

Look: bright pop-art gradients that flip colour on lyric hits (red, green, purple, blue, pink, gold) with sunburst rays,
halftone dots and glow blobs; sticker-style 3D words (Anton / Poppins Black, white outline, hard extrude) that slam,
slide, spin or drop on the words; sticker Santa, gifts, bells, candy canes, confetti, snowflakes; beat zoom-punch.
Plan (lyric → screen):
- 0–1.6 "Jingle bells" → HO HO HO + Santa · 1.6–2.7 → YOU'RE INVITED! + gifts · 2.7–4.4 → PREM & BURNIE, "invite you to their"
- candy-stripe wipe · 4.4–6.4 "Oh what fun" → CHRISTMAS (letter drop) BASH (starburst) 2026 · 6.4–8.6 "ride in a sleigh" → sleigh ride, LET'S PARTY!
- 8.64 "Hey" → comic HEY! burst · calendar flips to 25 DECEMBER 2026 · alarm clock rings at 7 PM ONWARDS
- vertical swipe · WHERE? + pin · HOTEL DAYAL INTERNATIONAL tapes, building lift 1→7, 7TH FLOOR, address
- gift box drops, lid pops, poster flies out · SEE YOU THERE! — PREM & BURNIE —
Export: `exports/2026-12-10_christmas-invite_v3.mp4`.

## v4 (2026-12-10) — "Santa & the magic envelope" from the user's script, v1 look
User: script `references/2026-12-10-christmas-santa-globe-script.txt` + "Refrence ka use krke banao jo first time banya tha bo sahi tha",
then "Music jo bheja tha wahi use kr lena baaki jo part bacha dubara YHI chala dena".
- Music: only the user's Jingle Bells track. `v4/make_music.py` plays it 0→13.12 s, then again from 4.39 s (same musical spot,
  found by chroma/onset match) to its end = 30.68 s. During the envelope (4.4–8.6 s) the same track is low-passed and quieter,
  so the music "changes, softer, magical"; it opens up bright at the globe. Rustle + chime SFX are code-made; footsteps Kenney CC0.
- Code: `src/InviteV4.tsx` (Composition `InviteV4`). Warm cinematic v1 look: gold Cinzel / Great Vibes, glow, bokeh, snow.
Shots: wide twilight village + walking Santa (0–2.2) · feet shot, boots + footprints (2.2–4.4) · golden envelope glowing on snow,
boots arrive (4.4–5.6) · gloved hands pick it up (5.6–6.7) · flap opens, golden glow, orb rises (6.7–8.6) · flash, 3D globe forms
above Santa's open hand, lights up on the beat (8.6–11.6) · zoom-through to globe close-up with sleigh orbit (11.6–14.9) · whip to
low angle, Santa looks up (14.9–17.4) · SAVE THE DATE arc + 25 DECEMBER, Santa waves (17.4–26.5) · globe fades into snow, Merry Christmas.
Export: `exports/2026-12-10_christmas-santa-envelope_v1.mp4`.

## v4 realistic (Santa & Magic Envelope v2) — 2026-12-10

User feedback on v1: "Santa ko aur realistic bana do, cartoon jaisa lag raha hai". User chose Figma AI images (credits approved).

- 6 Figma AI stills (gpt-image, 864x1536) in `assets/images/ai/2026-12-10-santa/`: 01-walk, 02-envelope-snow, 03-boots, 04-hands-open, 05-globe-hands, 06-wave.
- `v4/prep_ai.py` resizes them to `public/v4/ai/*.jpg` (1080x1920) and makes 2.5D layers with rembg + inpaint:
  walk_santa.png / walk_plate.jpg, wave_hand.png / wave_plate.jpg, env_letter.png / env_plate.jpg (manual polygon mask).
- `src/InviteV4.tsx` rebuilt: tracking walk with step bob, handheld boots shot, rack-focus envelope, letter lifts out of snow,
  hands open with god rays, code-made 3D globe forms in Santa's palm, close-up globe with sleigh, look-up shot,
  Santa waves (hand layer rotates at the wrist) under SAVE THE DATE / 25 DECEMBER, MERRY CHRISTMAS end card.
- Same timeline and music (user's Jingle Bells track, looped from 4.39 s) as cartoon v1.
- Export: `exports/2026-12-10_christmas-santa-envelope_v2.mp4`.
- Text upgrade (user: "Text bahut hi normal lg rha"): `Gold3D` (extruded gold letters, rim light, moving glint), `Ribbon` (red velvet banner with gold borders and swallowtail ends, unfurls) for DECEMBER, `Star4` twinkle stars. SAVE THE DATE arc, 25 and Merry Christmas all use Gold3D.

## v5 — professional invite (export `exports/2026-12-10_christmas-invite_v4.mp4`) — 2026-12-10
User: "Yaar jo 1st wala tha baisa hi banao and professional invitation bhejna toh usi hisab se banao".
Code: `src/InviteV5.tsx` (Composition `InviteV5`), same look and 5-scene story as v1 (envelope + wax seal on the table,
Santa opens it, reindeer wonderland title, hall + Save the Date card, venue + full poster), with all invite details.
- Text upgraded with `Gold3D` / `Ribbon` / `Star4` (exported from `InviteV4.tsx`): Invitation, Prem & Burnie, Christmas,
  BASH ribbon, Save the Date, Ho Ho Ho!, Venue, See you there!. Date card gets embossed red type and a shine sweep.
- Music: only the user's Jingle Bells track (`v5/make_music.py`, 0 -> 13.12 s then again from 4.39 s, 30.68 s, no filters).
- Scenes: 0 / 4.39 / 8.75 / 14.77 / 21.86 s (phrase points of the track); poster at 25.5 s, "See you there!" with the outro.
