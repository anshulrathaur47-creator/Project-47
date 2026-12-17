# Engaging explainer

A one-take visual story. A single **hero element** (in the reference style, a white ball that starts as a toggle's knob) travels through a chain of small interface "stations", and each station reacts to it: it rolls along a slider and pushes it to 100, falls off the end and bounces down a stack of notifications that pop up as it passes, lands on a keyboard and bounces key to key typing a word, hits return and is launched back into the air. The camera **never cuts**: it keeps the hero near the centre and zooms in for each interaction, and at the climax it pulls far out so the viewer sees the whole course laid out at once, before diving back in to where it all started.

For a product, the stations are the **steps of its workflow**, laid out spatially on one canvas, and the hero is the thing that moves through that workflow. The pull-out is the "now you get how it works" moment.

You write it as one HTML page that renders any frame from a time value, then render it to MP4 with motion blur and a soundtrack.

## Step 1: Get the brief (one message, then go)

Ask everything in **one** message, then work on your own. Only the product is required; for anything left blank, decide yourself and say what you chose.

1. **Product**: name, and what it does in a few sentences. A website URL is even better.
2. **The one thing** the viewer must remember (e.g. "type an idea, get a live app").
3. **Brand**: colours, fonts, logo file, or "use the website". If none, use the default palette below.
4. **Format**: 16:9 (1920×1080) or 9:16 (1080×1920). Default 16:9.
5. **Length**: default is given below for this style.
6. **Music**: their own track (a file path), or let you synthesise one. Default: synthesise.
7. **Direction** (optional): scenes they want, a tagline, a call to action, anything to avoid.

If they gave a URL, read it (web fetch) for the product's real wording, features, colours and font names before writing anything. Use their real words for UI labels and taglines.

**Never invent facts.** No made-up customer counts, revenue, ratings, testimonials or quotes. Numbers only if the user or the website states them; otherwise use relative bars, progress and placeholder skeleton lines. Example content inside the UI (a prompt, a file name, a project name, prices on a receipt) is fine and should be believable; claims about the product itself (stats, user counts, ratings, offers like "free") are not. Calls to action use only a URL or offer the user or the website gave; with none, end on the name and tagline.

**Logos.** Use a logo only if the user supplies the file or it is their own product and they asked for it. Otherwise write the name as text in the brand font. Third-party logos (integrations) only if supplied; otherwise neutral rounded tiles with the name.

Also ask for (optional): the **workflow in 3–6 steps** (what the user does → what the product does → the result). If they gave a URL, derive it from the site.

Default length for this style: **12 seconds**, seamless loop. Range 10–30 (longer = more stations, not slower stations).

## Step 2: Design the course, then build

### 1. Choose the hero

The hero is one simple, readable object the product's story is about, and it never disappears or gets replaced (it may change shape for a moment, then return): a ball/knob (default, works for anything), a text caret or cursor, a file or document tile, a message bubble, a coin or order, a data point. It should fit a station's interface naturally (a knob, a thumb, a key cap, a pin).

### 2. Map the workflow onto stations

Each step becomes one station: a compact real interface element that the hero physically interacts with, and that **visibly changes because of it**. Draw from these mechanics:

| Mechanic | The hero... | The station reacts |
|---|---|---|
| Toggle / button | is the knob, or presses it | switches on, colour fills |
| Slider / progress | rolls along it as the thumb | value counts up in a tooltip, track fills |
| Notification stack | falls and bounces on each card | each card pops in as it is hit, with a message that narrates the story |
| Keyboard / input | bounces key to key | each key presses down, letters appear in the input above |
| List / table | slides down the rows | each row highlights, ticks, or sorts |
| Chart | becomes the line's leading dot | the line draws behind it, bars rise as it passes |
| Chat | rides in as a bubble | the reply types out |
| Deploy / send button | is launched by it | a toast or URL appears |

The station labels and messages tell the story in a few words each, with some wit (the reference uses `Slider · Reached 100`, `Gravity · Something is falling`, `Messages · What now?`, then types `retry`). For a product, write them from its real workflow (e.g. a coding tool: prompt typed → `Agent · Writing 12 files` → progress → `Preview · Ready` → Deploy pressed → `Live at myapp.app`).

### 3. Lay out the world

Place the stations on **one large canvas** (about 3× the frame), in the order the hero visits them, so the path zig-zags (right along the top, down through the middle, across the bottom). Gravity should make sense: falls go down, launches go up. Leave each station's spot fixed for the whole video. The world is a dark canvas with a faint dot grid that moves with the camera (the grid is what makes the camera moves readable).

### 4. Script the hero's path

The hero's position is a pure function of time, built from segments between **contact points** (each contact is on a beat):

- **Rolling/sliding** along a station: position by `ease` or a spring along the track; the station's value is derived from the hero's position.
- **Hops and falls** between contacts: a parabola (`x` linear in time, `y = y0 + v·t + ½·g·t²`, solve `v` so it lands on the next contact at the beat). Gravity constant across the whole video.
- **Impacts:** squash on contact (scale 1.25 × 0.8 for about 60 ms, spring back), stretch along the velocity in flight (up to 1.15 × 0.9), plus a small push-down of whatever was hit.
- **The launch:** the last station fires the hero up and back toward the start in one long arc, while every station **resets in reverse** behind it (values count down, notifications dismiss, the input clears) so the loop closes. Run the launch arc in **slow motion**: first choose the apex height you want (the top of the course), which fixes the real flight time under your gravity, then warp time so that flight fills the reveal window, slowest at the apex (often 5–10× there; e.g. speed `1 − 0.9·sin(πu)^0.6` over the arc). Schedule the station resets **during the reveal hold**, after the viewer has seen the full course, not at the moment of launch.
- **Seam:** put the loop point at the hero's landing on the first station. `seek(duration)` must look exactly like `seek(0)`; the landing squash and key press also show at time 0. For sound, render the soundtrack inside `buildAudio` into your own slightly longer `OfflineAudioContext`, fold the tail past `duration` back onto the start, and play that buffer into the given context.
- **Gravity is side-on.** Lay the stations out so falls make sense from the side: notification cards form a staircase (each card offset sideways by more than its width, so the hero never passes through one), and the keyboard is seen head-on with the hero hopping between keys in small arcs.
- **The empty slot:** when the hero was part of a station (a knob, a thumb) and leaves, the station keeps a dim outline of the slot it left, which fills again when the hero returns.

### 5. The camera

The camera is the hard part; get it right before polishing anything else.

- **Follow:** camera target = a blend of the hero position (plus a lead of about 0.15 s of its velocity) and a fixed **anchor** for the current station, smoothed by a critically damped spring (`w` ≈ 6) so it never jerks on impacts. Weight toward the anchor about 0.7 during an interaction (the station stays framed), 0.15 during falls and hops (the hero leads), 0.85 on the payoff hold. The smoothing needs history, so **bake it at load** (see the page contract), starting at time 0 from the first station's fixed framing and blending into following over the first 0.8 s. The hero never leaves the middle half of the frame.
- **Zoom:** tight during each interaction: the station fills about half the frame width and the hero is **50–70 px on screen** (at 1080p). Slightly wider during falls and hops so the next station is already visible. Frame the station, not empty canvas.
- **The payoff hold:** before the launch, hold on the final result (the toast, the live URL) for 0.4–0.6 s, fully in frame.
- **The reveal:** on the launch, the camera stops following and eases to a fixed framing that fits the whole course (about 0.3×), with a slight 3D tilt (`perspective` + `rotateX` of 15–25°) for depth. Hold about 1 s while the hero arcs across it; scale the hero up and give it a soft halo so it stays the brightest, most visible thing (at least 24 px on screen). Then **dive** to a fixed framing of the first station, timed so the hero lands there as the camera arrives, and blend back into following.
- Real motion blur: the hero and the world smear on fast moves; that is part of the look.

### Look

- **Default palette** (dark iOS-like): canvas `#0C0C0E`, dot grid `#1E1E22`, surfaces `#1C1C1F` / `#2C2C2E`, text `#F2F2F7`, secondary `#8E8E93`, accent `#0A84FF`, hero white `#FFFFFF`. Brand colours replace the accent; the hero stays the brightest thing on screen. A light variant (canvas `#F2F2F4`, hero = accent) is fine if the brand is light.
- Real-looking system UI: toggles, sliders with tick marks, notification cards with an app icon square, a title, a body line and `now`; a keyboard with key caps and a return key. Font: SF-like (Inter or Geist).
- A cursor may start the chain (clicks the first station) and then gets out of the way.
- **Banned:** cuts, fades to black, text overlays that explain what is happening (the stations' own labels are the only text), more than one hero, stations that do not react, physics that look floaty.

### Sound

A tight, minimal groove at 110–120 BPM (soft kick, clicky hats, a muted pluck bass), and the **hero's contacts are the main instrument**: each impact plays a short pitched tick or marimba note (pitch rises as the story advances), key presses click, slider movement plays fine ticks that speed up with the value, notifications get a soft pop, the launch gets a whoosh up and the dive a whoosh down. Every sound lands exactly on its visual contact.

## How the page must be built

One self-contained HTML file (inline CSS and JS; images only if the user supplied them). Draw with DOM + CSS transforms, SVG, or one full-screen canvas, whatever fits.

**The page contract**
- `window.VIDEO = {w, h, duration}` and `window.seek(t)`, a **pure function of time**: it sets every element for time `t` (seconds). No CSS transitions or animations, no `setTimeout`, no state carried from the previous frame. Any frame must render correctly on its own, in any order. Measuring layout inside `seek` (e.g. `offsetLeft`, `measureText`) is fine; it is deterministic.
- Randomness (grain, particles, noise in audio) comes from a seeded generator, never `Math.random`.
- Anything that needs a history (a camera that lags behind a moving object, a simulation) is **baked once at load**: step it from 0 to `duration` at 1/240 s, store the values, and have `seek` read them back with interpolation. For loops, start the simulation from the state the loop begins in (see the style's seam rule).
- **Loops:** `seek(t)` uses `t % duration`; effects that straddle the seam (a landing squash, a sound tail) are drawn or mixed at both ends.
- With `?render` in the URL: no controls, no preview scaling; the stage is exactly `w × h` at the top-left. Without it: the stage is scaled with CSS to fit the window and the preview controls are shown.

> [Truncated by Studio47 at 12 KB. The full skill is in github:Barty-Bart/motion-graphics.]
