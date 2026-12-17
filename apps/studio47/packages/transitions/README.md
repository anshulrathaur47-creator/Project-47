# @s47/transitions

The 14 v1 transitions of BRIEF §1.5 as core `Transition` plugins (GLSL ES 3.00), the transition planner
(TR_CYCLE no-repeat, maxKinds, beat snap), automatic SFX cues, CPU references and the settle wobble.

## Shader contract
- Inputs: `uniform sampler2D uFrom, uTo` (premultiplied), `uniform float uProgress`, `uniform vec2 uRes`,
  `uniform float uSeed` (0..999), plus one uniform per schema param, named `u<ParamName>`
  (enum → `int` index, boolean → `float` 0/1, colour → `vec3` 0..1, point → `vec2`).
- Varyings: `in vec2 vUv` (0..1, origin bottom-left), `out vec4 outColor`.
- **Easing: the compositor passes LINEAR progress; every shader eases internally.** Each plugin sets
  `progressEase: 'linear'`, so a renderer that honours `progressEase` leaves the value untouched.
- Every transition outputs exactly `uFrom` at progress 0 and exactly `uTo` at progress 1.
- `transitionUniforms(def, params, progress, w, h)` gives every uniform except the samplers;
  `TRANSITION_VERTEX_SHADER` is a matching full-screen pass (3 vertices, no buffers).
- The window is centred on the cut (core `evaluate`): progress 0.5 = the cut.
- Pixel-sized params are given at 1080 px wide and scaled by `uRes.x / 1080`.
- No randomness: patterns use a PCG hash of (cell, step, `uSeed`). `uSeed` comes from `params.seed`,
  else a hash of `params.clipId` (core evaluate adds it).

## Transitions
| id | len | look | auto SFX |
|---|---|---|---|
| whip | 0.42 | strip slide 1+gap widths (gap and tilt corners mirror-filled, always opaque), quint, 1D Gaussian blur up to 64 taps, speed tilt, streaks; L/R/U/D | whip-pan (peak on cut) |
| zoom-through | 0.55 | outgoing zooms 1→3.2 with radial blur, bloom flash, incoming lands with back overshoot ~1.06 | whoosh-deep (peak on cut) + boom |
| cube-flip | 0.62 | ray-cast cube rotateY 90°, perspective 1200 px, face shading, 7-sample temporal motion blur | whoosh-fast |
| swipe-up | 0.45 | feed swipe: cards shrink, round corners, dim, vertical motion blur | whoosh-soft |
| push | 0.45 | contiguous push, motion blur, 4 directions | whoosh-soft |
| iris | 0.5 | shutter flash, circle 0→125% ease-out cubic, accent ring | camera-shutter + sparkle |
| shutter | 0.35 | staggered horizontal blades with edge glint | camera-shutter |
| flash-white | 0.2 | flash peaks on the cut, clips swap under it | pop |
| dip-black | 0.6 | fade to colour, hold, fade up | none |
| crossfade | 0.5 | smooth / linear / linear-light | none |
| glitch | 0.3 | RGB split, block displacement, slice tear, quantise, scanlines (seeded, stepped) | glitch |
| light-leak | 0.6 | procedural warm leak blobs + fBm, screen blend, exposure lift | swoosh-reverse |
| luma-wipe | 0.5 | noise / linear / radial / diamond luma map, soft edge, glowing front | none |
| zoom-blur | 0.4 | radial zoom-blur punch, short exposure flash | whoosh-fast |

## Planner
`planTransitions(cutTimes, beats, opts)` returns `TransitionInstance[]` (fits `TemplateApi.planTransitions`).
It also has non-enumerable `cuts` (adjusted times of the planned cuts), `allCuts` (adjusted times of every valid
cut, in time order, aligned with `items`), `items` (`index` maps back into the caller's `cutTimes`), `kinds` and
`warnings`. Duplicate cut times and cuts at or past `timelineEnd` get no transition (with a warning).
- **Options:** `cycle` (default TR_CYCLE), `maxKinds`, `minGap` (closer cuts become hard cuts), `seed`,
  `order` ('cycle' | 'shuffle'), `snapToBeats` (`{tolerance=0.12, preferDownbeats}`), `downbeats`,
  `durations` (a number or a per-id map), `durationScale`, `timelineEnd`, `params`, `sfx`.
- **Guarantees:**
  - no id repeats on consecutive cuts (when at least 2 kinds are available);
  - at most `maxKinds` distinct ids;
  - snapped cuts never cross or collapse onto each other;
  - windows never overlap (lengths are shortened when needed, with a warning);
  - output is deterministic for a given seed.
- **Variety:** direction-like params alternate on repeats (whip left/right). Seeded transitions get a seed per instance.
- `applyTransitionPlan(project, plan)` returns core commands and never mutates. For a cut that was
  snapped, it first rolls the cut onto the beat (`clip.trim` mode 'roll'), then emits `transition.set`
  on the incoming clip. `applyTransitionPlanDetailed` also returns warnings, and `trackCuts` lists a
  track's cuts.

## SFX cues
`cuesForProject(project)` gives `SfxCue[]` for instances with `sfx: 'auto'` (or a named SFX id). Each cue lines up the sound's measured
peak (`SFX_TIMING`, checked against the decoded OGGs in the browser test) with its anchor.
For example, a whoosh peaks exactly on the cut, so it starts 0.165–0.515 s before it. Visibility follows core `evaluate`
(hidden / non-solo tracks skipped).

## Settle wobble
`settleWobble(dt)` is the 0.15 s scale bump on the incoming clip after the window. A shader cannot draw
it because it falls outside the window, so the compositor or a template applies it.

## Tests
- `npm run test -w @s47/transitions`: planner properties over 50 cuts, beat snap, apply via core store and evaluate, schema/uniform contract, SFX cue offsets, CPU references.
- `npm run test:browser -w @s47/transitions`: real Chromium (SwiftShader WebGL2). Every shader compiles and links, and every schema uniform is active. Diff at p=0 and p=1 is under 1% (exact for flash-white and dip-black). Mid-transition must differ from both endpoints. CPU matches GPU within 2.5/255. Output is deterministic and glitch seeds differ. The swipe-up card interior is checked against a regression. Every transition except cube-flip and swipe-up must stay fully opaque mid-move for all directions (catches transparent gaps and dark blur fringes at the frame edges). SFX peaks are measured. Writes `test/out/contact-sheet.png` and `test/out/browser-report.json`.

## Known limits
- `shaders.ts` loads GLSL with Vite `?raw` imports. A non-Vite bundler needs a raw-text loader for `.glsl`.
- Some effects run in the compositor, not the shader: the settle wobble, and drawing the cube-flip's
  black surround over a background. The cube (cube-flip) and the area around the shrunken cards (swipe-up)
  are transparent, so the lower tracks or the canvas background show through, as a feed swipe would.
- Heavy shaders (whip / swipe-up up to 64 taps, cube-flip 7 samples, zoom-through 24 radial taps) have
  to be timed on real mobile GPUs. If they are too slow, lower the `blur` / `motionBlur` params in a
  "lite" preview mode.
