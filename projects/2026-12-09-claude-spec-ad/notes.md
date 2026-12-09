# Claude spec ad — "Claude, will you hire me as your video editor?"

**Ask (2026-12-09):** the user sent a "Google, will you hire me as your video editor?" spec-ad edit
(`inspirations/2026-12-09_claude-ref.mp4`) and asked us to reverse-engineer it and make a much stronger version for **Claude**.

Export: `exports/2026-12-09_claude-spec-ad_v1.mp4`, 1440x2560 (2K), 30 fps, 51 s, -14 LUFS.

## What the reference does (analysis in `references/analysis/claude-ref-1209/`)
- 53 s, ~112 bpm, creator-face hook with a serif line, then a fast product montage: glowing input pill, logo morph
  into rings and dots, icon grid, chip cloud, phone prompts, beat cards, collage zoom-out, voice/AI mode, icon pops, logo.
- Weak spots we fixed: the content is letterboxed 16:9 inside the 9:16 frame, and only ~10% of its cuts land on the beat.

## Our version
- Full-frame 9:16, 2K, every scene change and pop on the 120 bpm grid (beat = 0.5 s, drop at 8.0 s).
- Our own score (`tools/music.py`, numpy/scipy synth: Dm9-Bbmaj7-Fmaj7-Cadd9, riser + gap before each drop).
- Palette: cream `#F0EEE6`, clay `#D97757`, ink `#141413`, sage, sky. Type: Instrument Serif (headlines),
  Source Serif 4 (Claude replies), Inter (UI), JetBrains Mono (code), Noto Sans Devanagari (Hindi).
- The spark is our own code-drawn 12-ray shape (`src/kit.tsx`), not the official logo file. End card says
  "Spec ad · Not affiliated with Anthropic". No made-up stats or feature claims; the terminal steps are the real
  steps used to make this reel.

| Time | Scene | Transition / SFX |
|---|---|---|
| 0-4 | Hook: chat box types "Claude, will you hire me as your video editor?", cursor clicks send | typing, pop |
| 4-8 | Spark thinks, reply "Interesting. *Show me what you've got.*" | spark flies to centre, zoom-through + riser |
| 8-12 | Cream brand burst: spark lands, orbit rings, "Think. Write. Code. Create." on the beats | boom, word hits |
| 12-16 | Dark 3D chip cloud (fly-through), "Reel ke liye hook likho" lights up | iris from the spark, ding, rush into chip |
| 16-20 | Clay bg, 3D phone: "Meri reel ke liye 5 viral hooks likho" -> 5 Hinglish hooks stream | whip-pan push |
| 20-22 | 4 beat cards: Write / Code / Analyze / See | push left, push up, push right, zoom |
| 22-26 | Artifact: code writes itself on top, "Reel Planner" app builds below, zoom-out to 3x3 collage | camera shutter, glitch cut |
| 26-32 | Claude Code terminal: real steps (Read notes, music.py, SpecAd.tsx, render 1530 frames) -> 3x3 terminals, "This reel? Made with Claude Code." | vertical swipe |
| 32-36 | Research: best time to post reels -> sources -> answer card (generic advice) | blinds |
| 36-40 | Vision: handwritten shoot list photo, scan line, "Isko table mein badlo" -> table | 3D cube flip |
| 40-44 | Voice orb: "Kya tum Hindi mein baat kar sakte ho?" -> "हाँ, मैं हिंदी में भी बात कर सकता हूँ।" | zoom into orb |
| 44-48 | 8 glossy app tiles pop on dotted 8ths, collapse into the spark | pops, ding, boom |
| 48-51 | End: spark, "So… am I hired?", @anshul_rathaur47, spec-ad note, fade | boom, sparkle, pop |

## Build
```
python3 tools/music.py          # out/music.wav
npx remotion bundle src/index.ts --out-dir=build
tools/stills.sh p1 <frames…>    # half-res preview stills
npx remotion render build SpecAd out/silent.mp4 --gl=swangle --muted --concurrency=4 --crf=15
python3 tools/mix.py            # out/mix.wav (music + CC0 SFX)
```
The composition is 1440x2560 and scales a 1080x1920 design space by 4/3 (Remotion's `--scale=1.3333` gives a
non-integer height and fails).

## Ideas for v2
- Put the user's own face/selfie clip in the hook (like the reference) asking the question to camera.

## v2 — simple ad (user feedback: "kaam mat ginao, simple advertisement type banao")
No feature list. One idea, 21 s, composition `SimpleAd` (`src/SimpleAd.tsx`), score `tools/music2.py` (felt piano + pad,
soft drop at 8 s), mix `tools/mix2.py`. Export `exports/2026-12-09_claude-spec-ad_v2.mp4` (2K, -14 LUFS).

| Time | Beat |
|---|---|
| 0-4 | Dark. Cursor types "A blank page.", erases, "Too many thoughts." with faint drifting thoughts |
| 4-8 | Ask Claude: "Kahan se shuru karun?" -> spark thinks -> "Chalo, saath mein sochte hain." -> warm light opens |
| 8-12 | Cream: spark lands, "Every big idea starts with a *conversation.*" |
| 12-16 | Brand: spark + "Claude" + "Just ask." with a warm light leak |
| 16-21 | "Claude, will you hire me *as your video editor?*" + @anshul_rathaur47 + spec-ad note, fade out |

## v3 — hype montage like the reference (user feedback: "Bahut tagda hona chahiye like refrence")
Reference-style motion-graphics montage, almost no reading, full-frame 9:16, every move on the 120 bpm score
(`out/music.wav` from `tools/music.py`). Composition `Hype` (`src/Hype.tsx` routes `src/hypeA.tsx` 0-22 s and
`src/hypeB.tsx` 22-51 s; scenes take global time `t`). Mix `tools/mix3.py` (CC0 SFX on every hit).
Export `exports/2026-12-09_claude-spec-ad_v3.mp4` (2K, -14 LUFS).

| Time | Scene |
|---|---|
| 0-4 | Hook: "Claude, will you hire me *as your video editor?*" on bokeh, squashes into a glowing line |
| 4-8 | Light streak -> glowing "Ask Claude anything" pill, sparkles, zoom-through + flash |
| 8-12 | White: spark lands, rays pull into a gradient ring, dots burst, bubbles pop, gradient flood |
| 12-14 | Rainbow icon grid pops from the centre, zoom into the dark spark tile |
| 14-17.5 | Dark 3D cloud of glass UI pieces around the spark, "Thinking ●●●", collapse to a twinkle |
| 17.5-20 | Phone: "What shall we make?", types "Make my reel unforgettable", zoom, send + flash |
| 20-22 | 4 colour cards, hard cut every beat |
| 22-26 | "Create" button -> clock -> checklist ticks -> pull out to a collage row, pan |
| 26-32 | Amber: pill -> dot column -> glass panel -> round watch card -> row of phones, whip-pan |
| 32-36 | White: input pill, cursor taps the mic, waveform, "Hey Anshul", aurora image |
| 36-40 | Phones on white, hard cuts (pink, aurora, chat list, "Live" close-up), "Hey Anshul, *what shall we make?*" |
| 40-44 | "Edit my reel on the beat" -> Editing… -> "Your reel is ready" -> zoom into play + flash |
| 44-48 | Clay chat icon, then one glossy app icon per beat, spark |
| 48-51 | Spark + "So… am I *hired?*", @anshul_rathaur47 pill, "Spec ad · Not affiliated with Anthropic", fade |

Gotcha: a transformed `full` layer clips its children to 1080x1920 *before* the transform, so moving rows/collages need
`overflow: "visible"`.

## v4 — neon stage lighting (user feedback: "Background bahut hi basic h lighting neon bagera bhi toh rakho")
Same v3 edit and mix, but every scene now sits on a neon stage (`src/stage.tsx`):
- `Stage`: dark gradient + drifting colour glows (`Orbs`), stage light `Beams` from above, a perspective neon grid
  `NeonFloor` that scrolls toward camera, a `NeonRing` tube behind the subject, floating `Sparkles`, vignette.
  Floor, beams and ring pulse on every kick (120 bpm, `pulse(t)`).
- Looks per scene: `LOOK.night / amber / violet / rose` (all former white scenes are now dark neon; text recoloured with glow).
- Colour cards: lit radial gradients, white beams, a neon ring and a specular `Sweep`.
- Global: warm/violet `Leak` washes on the cuts and anamorphic `Flare` streaks on the flash hits (`src/Hype.tsx`).
Export `exports/2026-12-09_claude-spec-ad_v4.mp4`.
