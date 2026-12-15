# @s47/ai: offline AI tools (WP09)

Every tool is a core `AiTool` (`offline: true`, all three platforms, `models` = ModelRefs from the
`@s47/assets` catalog). Tools never mutate a project: they return `analysis` plus core commands
(`analysis.set`, `clip.add`, `param.set` / `keyframe.add`, `clip.update`, `marker.addMany`,
`project.setDefaults`) that the caller dispatches as one undoable batch.

`registerAll(reg)` registers: `asr`, `auto-captions`, `face-track`, `reframe`, `bg-remove`,
`scene-detect`, `clip-miner`, `director`.

| Tool | What it does |
|---|---|
| `asr` | Calls `ctx.bridge.asr({ref, lang, range, signal})`. Accepts an async iterable of `{progress}` / `{words}` / `{chunk}` events, a promise, or a direct `{words}` / `{chunks}` result. Raw sherpa token chunks go through `wordsFromTokens` (same rules as the Kotlin/desktop grouper). Output: `analysis.words` + `lang` (`hi`/`en`/`hinglish`/`ur`), sentences, and `urduLines` (lines with > 40% Arabic-script letters, for the text package's transliterator). |
| `auto-captions` | Reuses `analysis.words` (or runs ASR), optionally calls an injected `options.aligner(asrWords, lyricsOrScript)` (from @s47/text, never imported here), paginates with an injected `options.paginate(styleId, words)` or a built-in fallback, and emits one `CaptionClip` (`clip.add`) with the project's default caption style, timed to the media clip that plays the asset. |
| `face-track` | BlazeFace short-range (VIDEO mode, 320 px, every 3rd frame) with pose-landmarker-lite head-box fallback → `analysis.faceTrack`. |
| `reframe` | Face samples → weighted multi-face subject → 5% dead zone → One-Euro → clamp → hold-jump at scene cuts (from `analysis.cuts` or detected on the fly) → RDP-reduced crop keys → `param.set` + `keyframe.add` on `MediaClip.crop` for every clip of the asset. Targets 9:16 / 1:1 / 4:5 / any ratio. |
| `bg-remove` | Selfie / landscape segmenter → confidence mask → 3 px feather (at output width) → temporal EMA α 0.6 (reset at cuts) → 8-bit mattes in a `MatteCache` (ImageData / ImageBitmap views, LRU) → `clip.update {matte:'person'}`. `auto` on landscape sources probes landscape vs selfie on the first 3 frames and keeps the better one. |
| `scene-detect` | HSV 16x4x4 histograms on 160x90 at 12 fps, chi-square, adaptive mean + 3σ over 1 s with floor 0.35, min shot 0.4 s, each cut refined to the exact native frame; plus luma black/fade detection (fade-out→fade-in gives one cut mid-black). |
| `clip-miner` | 20–60 s candidates snapped to sentence ends; score = 0.35 hook (Hinglish/Devanagari/English list, numbers, question opener; first 3 s weighted) + 0.25 RMS energy (recording's own p10..p95 scale) + 0.2 speech density + 0.2 completeness; greedy non-overlapping picks → chapter markers. |
| `director` | Rule router (screen recording? song/lyrics? speech? faces? BPM? orientation? genre words?) → `{templateId, captionStyle, look, aspect, alternatives, reasons[], suggestTools}` using §1.9 ids. Includes a screen-recording heuristic on frames + file name. |

Frames come from `options.pixelSampler` / `options.sampler` / `options.frames` (a core `FrameProvider`)
or, on the main thread, `ctx.openMedia` → `<video>`. `src/vision/vision.worker.ts` runs MediaPipe in
a module worker; `createVisionWorkerClient(worker)` gives async `face` / `pose` / `segmenter` objects
that plug into `trackFaces` / `segmentRange` / the tools (`options.detectors`, `options.segmenter`).

Everything is local: the wasm folder comes from `options.wasmBase` or `ctx.modelUrl(MEDIAPIPE_WASM_REF)`
(copy `node_modules/@mediapipe/tasks-vision/wasm` to `assets/mediapipe/wasm`), models from
`ctx.modelUrl(ModelRef)`. CDN / Google storage URLs are refused (`assertLocalUrl`).

## Tests
- `npm run test -w @s47/ai` (Vitest, node): token→word grouping on the recorded sherpa fixture and on
  `toba_vo_20s.words.json` reshaped as tokens, VAD chunk plan, Urdu detection, asr/captions tools with
  mock bridges, reframe planner + commands, segmentation maths, MatteCache, scene cuts on `cuts.mp4`
  (ffmpeg-decoded) and black fades on `black1s.mp4`, clip miner, director fixture profiles
  (`test/fixtures/director_profiles.json`), registerAll.
- `npm run test:browser -w @s47/ai` (Vite bundle + Playwright + /opt/pw-browsers/chromium): MediaPipe
  face + pose load from local files, reframe on `face_16x9.mp4` (face centre in the middle 40% of the crop,
  jitter), segmentation mask non-empty, the vision worker end to end, and no request leaves the local server.

## Known limits
- ASR needs the native bridge (Electron utility process / Android plugin). The web build without a
  bridge reports "ASR is not available"; there is no WASM ASR in v1.
- MediaPipe tasks-vision 1.4.0 sends usage telemetry to `odml.pa.googleapis.com`. When vision first
  loads, `blockMediapipeTelemetry()` wraps `fetch` / `sendBeacon` in that realm (main thread or worker)
  to answer those hosts locally with 204. Other requests are untouched.
- In a module worker MediaPipe's loader clears `self.ModuleFactory` after each task, and ES modules run
  only once, so the loader restores it from the cached module before each task (`ensureModuleFactory`).
- The landscape selfie model misses the stylised 3D face of the fixture; the general selfie model finds it
  on most frames (not every frame: coverage dips at some positions). `auto` therefore probes both.
- The pose fallback is tested with synthetic landmarks only; BlazeFace found the fixture face on 50/50
  sampled frames, so the browser test never needed the fallback.
- Clip Miner's energy needs `OfflineAudioContext` (browser/worker) or a pre-computed `options.rms`;
  without one the energy part is neutral (0.5) and a warning is returned.
- Director thresholds (screen score, speech/face ratios, BPM bands) are heuristics checked on fixture
  profiles, not trained.
- `models.ts` imports `modelsCatalog` from `@s47/assets`, so bundles that include this package (also the
  worker) carry the assets manifest. That is only URLs and JSON, not the media itself.
