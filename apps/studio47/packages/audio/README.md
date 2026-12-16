# @s47/audio

Studio47's audio engine (BRIEF §1.7, WP08): the WebAudio mix graph for live preview and export, ducking, EBU R128 loudness, true-peak limiting, beat / onset / tempo / downbeat / silence / filler analysis, RNNoise denoise, a deterministic SFX + music-bed synth (port of the user's `make_sfx.py`) and a search wrapper over the `@s47/assets` SFX and music library. UI-free, no side effects on import (the RNNoise wasm and the analysis worker load lazily). Depends only on `@s47/core` and `@s47/assets`.

## Modules
- `mix/plan.ts`: `planMix(project)` builds voices with the same semantics as `core.evaluateAudio` (muted/solo tracks, freeze frames, `hasAudio`): source window, speed, reverse, and a gain envelope = clip gain keyframes × fades × crossfades × ducking (track gain is applied on the track bus) and tracks (gain, pan, mute/solo, role). 30 ms fades are added automatically at every cut (not at an untrimmed file start/end); transitions become equal-power crossfades on source handles.
- `mix/graph.ts`:
  - `buildOfflineMix(project, {sources, cues, sampleRate, range})` is the core `AudioMixer`. It renders an `OfflineAudioContext`, then runs the master chain (normalise to the project loudness target, then the −1 dBTP limiter). `renderOfflineMix` also returns the plan and the master report. `createAudioMixer(defaults)` returns an `AudioMixer` object.
  - `buildLiveMix(ctx, project, opts)` builds the same node graph on a live `AudioContext` with `play / pause / seek / stop`, mute/solo/gain updates, a meter and an `ended` callback.
- `mix/pcm.ts`: `renderPlanPcm`, a pure-JS reference mixer of the same plan. Node tests use it, and the browser tests compare it with WebAudio (difference < 4e-7 offline).
- `mix/ducking.ts`: speech tracks are found by name or role, or by analysis. The sidechain comes from ASR words, or else from a hysteresis RMS VAD of the speech audio. The result is a gain envelope on music: −12 dB, 80 ms attack (look-ahead, so the music is already down when the word starts), 300 ms release. The live and offline graphs schedule the same automation.
- `mix/decode.ts`: `AudioDecodeCache` (keyed by asset id or SFX id; it de-duplicates in-flight decodes and caches reversed buffers), `decodeToPcm`.
- `mix/cues.ts`: `defaultCues` (transition SFX auto-cues), plus `synth:<id>[:seed]` refs that are rendered by the synth instead of being fetched.
- `loudness/`: `r128.ts` (BS.1770-4 K-weighting at any sample rate, momentary 400 ms / short-term 3 s / integrated with −70 LUFS absolute and −10 LU relative gating, LRA), `truepeak.ts` (4× polyphase oversampling), `limiter.ts` (lookahead brickwall, true-peak aware, −1 dBTP), `normalize.ts`. Targets: −14 for IG/YT, −16 for podcast, −24 for ASMR.
- `analysis/`:
  - `stft` (radix-2 FFT, Hann 1024/512)
  - `onset` (log spectral flux, moving median 0.1 s × 1.5 + δ, minimum gap 70 ms)
  - `tempo` (autocorrelation over 60–180 BPM with a log-normal tempo prior, harmonic reinforcement, octave check and confidence)
  - `beatDP` (Ellis 2007 dynamic programming)
  - `downbeat` (low-band < 150 Hz energy phase every 4 beats)
  - `silence` (20 ms RMS, enter < max(−45, min(−35, floor + 6)) dBFS (the cap stops continuous music or dense speech from having quiet passages cut), exit −40, min 350 ms, pad 80 ms, zero-crossing snap)
  - `fillers` (um, uh, umm, aaa, hmm, matlab, haan, like, basically, toh, Devanagari forms, elongations; discourse words only when isolated by pauses)
  - `analyzeAudio`, which returns {beats, downbeats, bpm, onsets, silences, loudnessLUFS, peaks}
  - `plans.ts`: `cutSilencesPlan` / `cutSilencesCommands` (ripple `deleteRanges`, mapped through clip speed, offset and reverse), `cutFillersPlan`, `beatSyncPlan`, `beatMarkersCommands`
  - `analysis.worker.ts` and `AudioWorkerClient` (transferable PCM, progress, abort)
- `denoise/rnnoise.ts`: `@shiguredo/rnnoise-wasm`, offline at 48 kHz in 480-sample frames, with resampling in and out, a dry/wet mix and delay compensation. The wasm is inlined in the package JS, so the bundle ships it locally and no network is needed.
- `synth/`: whoosh, riser, boom, pop, ding, shutter, heartbeat, glitch (plus aliases) and `synthBed({mood, bpm, bars|duration, seed})` (sad / chill / upbeat). Output depends only on (id, seed, sampleRate) and uses the seeded PRNG from core.
- `library/`: `searchLibrary` / `searchSounds` over the asset manifests plus synth sounds, with category filters and Hinglish synonyms. Also `pickMusicBed`.
- `tools.ts`: the AiTools `audio-analyze`, `silence-cut`, `filler-cut` and `denoise`. They return commands and analysis only.

`registerAll(reg)` registers those four AiTools in `reg.aiTools`.

## Speed and pitch
Speed is varispeed: `AudioBufferSourceNode.playbackRate`, and the PCM reference uses Hermite resampling. Pitch follows speed like tape, so 2× plays one octave up. Reverse plays a reversed copy of the buffer, which is cached.

## Tests
- `npm run test -w @s47/audio` (Vitest, node, about 3 s):
  - beat120: 120 ±1 BPM, F1 ≥ 0.9 at ±70 ms
  - silence3: 3 ranges within 60 ms
  - −20 dBFS sine reads −23.0 ±0.5 LUFS
  - ducking: 12 ±1 dB
  - synth hash determinism
  - "whoosh" search returns ≥ 3 entries
  - plans, tools and WAV I/O
- `npm run test:browser -w @s47/audio` (Vite + Playwright Chromium, about 12 s). These run on real `OfflineAudioContext` and `AudioContext`:
  - offline mix RMS envelope (2 clips + fades + SFX cue)
  - speed, reverse and crossfade match the PCM reference
  - ducking in the export
  - master to −14 LUFS and ≤ −1 dBTP
  - range export
  - live play, seek, mute, pause and ended
  - RNNoise
  - the analysis worker
- `npm run typecheck -w @s47/audio`.

## Known limits
- Speed changes shift pitch; there is no pitch-preserving time stretch yet (phase vocoder or WSOLA is future work).
- Ducking uses a VAD or ASR words, not a true per-sample compressor sidechain. It is computed before playback, so live edits to the VO need a re-plan (`buildLiveMix` rebuilds on project change).
- Tempo is limited to 60–180 BPM, and constant tempo is assumed (one DP grid). Use tap tempo for octave errors and songs whose tempo drifts.
- Ducking follows the speech track's mute state at plan time. Muting or unmuting the VO live in the preview changes its level at once, but the music keeps the old duck curve until `LiveMix.update(project)` re-plans.
- Loudness normalisation measures the rendered range. A partial (`range`) export is normalised on its own, so its gain can differ from a full export's. Pass `master: false` or `master: { targetLufs: false }` for range previews that must match the full mix level.
- Track pan (an optional `pan` on the track) is added to each clip's pan and applied by one StereoPannerNode per voice, not by a second panner on the track bus. This keeps the WebAudio graph and `renderPlanPcm` identical.
- RNNoise runs offline only, on the main thread or in the worker. It is not a real-time AudioWorklet.
- GTCRN enhancement, stems export and vocal separation are later work (L in BRIEF).
