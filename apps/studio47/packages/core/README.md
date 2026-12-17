# @s47/core

The data model, command set, editor store, evaluator and time maths that every other Studio47 package builds on. UI-free, no side effects on import, deterministic (no `Math.random` / `Date.now` in evaluation).

## Modules
- `model.ts`, `registry.ts`: the frozen contract (BRIEF §2.2–2.3). Only optional fields were added (`CommandResult.error`, `createdIds`).
- `time.ts`: `frameClock`, `toFrame/toTime`, `Sequence`, `interpolate` (Remotion-compatible, clamp/extend/identity), easings (linear, hold, cubic in/out/inOut, back, pop, bounce, elastic, CSS `bezier`), Remotion-compatible `spring` / `measureSpring` / `springClosedForm`, seeded `hashString` / `mulberry32` / `random`, `valueNoise1D` / `fractalNoise1D` / `shake`.
- `params.ts`: `resolveParam` (numbers, #hex colours, Rect, arrays, objects; ease of the left keyframe shapes the segment, `hold` steps), path helpers (`transform.scale`, `effects.<id>.params.amount`, `props.color`).
- `commands/*` + `apply.ts`: `S47Command`, `COMMAND_TYPES` (runtime catalogue with payload docs for templates and the assistant), `applyCommand` / `applyCommands` (pure, atomic, structural sharing).
- `store.ts`: `createEditorStore` (zustand vanilla): atomic dispatch, undo/redo with labels, batch ids, selective `undoBatch` (replays later steps with the same generated ids), coalescing, revision counter.
- `evaluate.ts`: `evaluate(project, t)` → `RenderGraph` (memoised per project object + frame), `evaluateAudio`, `segmentGain`, `transitionCues`.
- `project.ts`: `createProject` with house defaults, `projectDuration`, `findClip`, `clipsAt`, `linkedClips`, `exportFileName`, `newId`.
- `migrate.ts`: schema migrations (legacy → v1), `parseProject`, `serializeProject`, `validateProject`.
- `psf.ts`: PSF v1 compact text for the Claude assistant, `psfDiff`.

## Semantics worth knowing
- Times are timeline seconds. Keyframe times, `TextClip.words` and `CaptionClip.cues` are clip-local.
- Transitions belong to the incoming clip and are centred on the cut: window `[B.start - d/2, B.start + d/2)`, `from` = outgoing clip (played past its out-point on source handles), `to` = incoming clip (before its in-point). Progress is linear; the renderer applies the plugin's `progressEase`.
- Reversed media plays `[in, in + duration·speed]` backwards: `srcTime = in + (end - t)·speed`.
- Magnetic tracks (the default "Main" track) are always packed from 0 with no gaps.

## Tests
`npm run test -w @s47/core` (vitest) and `npm run typecheck -w @s47/core`. `test/commands.test.ts` fails if any `COMMAND_TYPES` entry is not exercised.

## Review notes (adversarial pass)
- `transition.set` caps the duration at the shorter of the incoming clip and its touching previous clip, so two transitions on one clip never overlap.
- Magnetic compaction moves linked followers on other tracks; a follower that would overlap is re-placed on a free compatible track (or a new one) with a warning.
- `insertGap` leaves magnetic tracks unchanged (they hold no gaps). Range edits that change nothing return the same project object (no empty undo step).
- `clip.update` with `allowTiming` refuses a start/duration patch that would overlap another clip.
- `skipHistory` dispatches are re-applied after undo / redo / undoBatch, so non-undoable data (analysis) is never lost.
- `psfDiff` reports a clip that changed track (`~ c:… @t:<track>`).
- `interpolate` applies easing only inside the input range; extension outside is linear (Remotion applies the easing to the extended progress too).
- A transition on a clip with no previous clip is still centred on its start, so at t = 0 it is already half done.

## Known limits
- `spring()` is checked against its own closed form and hand-computed reference values (Remotion's algorithm is reproduced; the Remotion package itself is not installed here to compare against directly).
- `undoBatch` of an older batch fails (and changes nothing) if a later edit depends on what the batch created; the error is in `store.store.getState().lastResult`.
- Fixture face track (`fixtures/face.json`) is an approximate box from the overlay geometry, not a detector result. The face is a 3D-animated character (from the user's Toba Toba reel); MediaPipe detection on it is WP09's concern.
- `fixtures/lyrics_toba.txt`: the Devanagari lines are the Whisper text for 0–20 s; the last Roman script sentence runs past 20 s (the VO is cut mid-sentence).
