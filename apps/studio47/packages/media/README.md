# @s47/media (WP03)

Import, probe, decode, thumbnails, waveforms, export and post-export QC for Studio47. It depends only on `@s47/core` and runs on web, Android WebView (Capacitor) and Electron. It is UI-free, and nothing runs on import.

## Modules
| File | What it does |
|---|---|
| `source.ts` | `MediaInput` (Blob/File, range-capable URL, bytes) → mediabunny `Source`; `inputSize` and `readRange` read byte ranges (HEAD, then Range, then GET). |
| `probe.ts` | `probeMedia(src)` → kind, duration, display width/height, fps (snapped to NTSC/PAL rates), VFR flag, hasAudio, rotation, codec + RFC 6381 string, audio codec/rate/channels, canDecode, startTime. `fingerprint(src)` = `s1:` + sha1(size u64 LE ‖ first 64 KB ‖ last 64 KB). `assetFromProbe` returns only the frozen `Asset` fields. Stills use `createImageBitmap` (EXIF orientation applied). |
| `frameProvider.ts` | `MediaFrameProvider` implements core `FrameProvider`. Preview: `CanvasSink` iterator with 0.5 s look-ahead and a 24-frame LRU per asset. A backward or far jump cancels the stale iterator. When scrubbing, a request that a newer one overtakes returns the nearest cached frame and does not decode. Export: frame-exact (the last frame with timestamp ≤ t, as `VideoSampleSink.getSample` defines it). Up to 3 sequential sample cursors per asset, so every packet is decoded once. Handles VFR, clamps before the first and after the last frame, and draws rotated sources upright (display-size canvases from a small reused ring, tested with a 90° display-matrix clip). Images are assets too. |
| `thumbs.ts` + `thumbs.worker.ts` | `generateThumbs(src, {count, height})`: a filmstrip at bucket centres via `canvasesAtTimestamps`, returned as transferable ImageBitmaps; `stripToSprite` builds a sprite sheet. |
| `waveform.ts` + `waveform.worker.ts` | `decodeWaveform`: streams min/max/RMS per bucket (default 100/s) through `AudioSampleSink`. It drops AAC priming, and falls back to `decodeAudioData` when WebCodecs cannot decode the codec. Also `PeakBuilder`, `downsamplePeaks`, `peaksToBuffer`/`peaksFromBuffer`, and `WaveformCache` (memory + persistent KV, keyed by fingerprint, de-duplicates concurrent requests). |
| `workerClients.ts`, `worker/rpc.ts` | Typed RPC over postMessage with transfers, progress and AbortSignal cancellation. |
| `export/pipeline.ts` | `ExportPipeline.run({project, compositorFactory, frames, mixer, sources, sink, onProgress, signal, preset, range, cues, …})`. For each frame: `core.evaluate`, then `compositor.render`, then `CanvasSource.add(i/fps, 1/fps)` (awaited, which gives backpressure). Audio: `mixer.buildOfflineMix` is conformed to 48 kHz stereo and fed in 1 s `AudioSample`s interleaved with the video. Output is `Mp4OutputFormat({fastStart:'reserve'})` through `StreamTarget` → `WritableSink`. Bitrate is lowered automatically to fit size caps such as WhatsApp Status. When the preset fps differs from the project fps (Reels 60 from a 30 fps project), frames are evaluated on `exportEvalProject(project, fps)` so no frame is a duplicate. |
| `export/sink.ts` | `WritableSink {write(position, chunk), close(), abort?()}`, `BlobSink` (web), `fileSystemWritableSink` (OPFS/FSA), `sinkToWritableStream`. |
| `export/capabilities.ts` | Video ladder for 1080x1920: prefer-hardware, then no-preference, then 1088x1920 aligned (prefer-hardware, then no-preference), then `null` (ffmpeg.wasm). Audio: native AAC, then `registerAacEncoder()` (WASM AAC), then Opus (flagged). `probeCapabilities()` for diagnostics. Probes can be injected. |
| `export/aacFallback.ts` | Registers `@mediabunny/aac-encoder` once, idempotent. |
| `export/ffmpegWasm.ts` | Lazy single-thread ffmpeg.wasm fallback. JPEG frames are encoded in 5 s segments, so wasm memory stays bounded, then muxed with the WAV audio as AAC into a faststart MP4. Refuses CDN URLs. |
| `export/nativeFfmpeg.ts` | Argument builders for the Electron native ffmpeg (NVENC/QSV/AMF/x264/x265/ProRes) and the `-progress` parser. The platform package runs the process. |
| `presets.ts` | `EXPORT_PRESETS`: `reels_1080x1920_30` (10/14 Mbps, house default), `reels_1080x1920_60`, `shorts`, `tiktok`, `whatsapp_status` (30 s, 16 MB), `yt_1080p`, `square_1080`, `4x5_1080x1350`. Also `exportFilename` → `YYYY-MM-DD_<slug>_vN.mp4` (the slug keeps Devanagari), `fitBitrateToSize`, `estimateBytes` and `resolveExportSettings`. |
| `loudness.ts` | A small ITU-R BS.1770-4 meter: K-weighting for any sample rate, gated integrated loudness, momentary and short-term max, LRA and sample peak. It matches ffmpeg `ebur128` (−35.8 LUFS on `black1s.mp4`). |
| `qc.ts` | `runQc(file, {project})`: black-frame runs (a 64 px luma probe, like `blackdetect`), silence (−50 dBFS, ≥ 1 s), clipping runs, loudness against the target (±2 LU), size and duration caps, text/caption/element layers outside the safe zones (keyframes sampled; an optional `measure` callback gives real boxes), and handle presence. Messages are in Hinglish. |

`registerAll(reg)` registers nothing: media ships no registry plugins.

## Using it in the app
```ts
const thumbs = new ThumbsWorkerClient(new Worker(new URL('@s47/media/thumbs.worker.ts', import.meta.url), { type: 'module' }));
const wave = new WaveformWorkerClient(new Worker(new URL('@s47/media/waveform.worker.ts', import.meta.url), { type: 'module' }));
// ffmpeg.wasm fallback: local files only (Vite copies them into dist/assets)
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
await ExportPipeline.run({ ..., ffmpeg: { coreURL, wasmURL } });
```
`@ffmpeg/ffmpeg` starts its own worker with `new URL('./worker.js', import.meta.url)`, which Vite bundles. The browser test bundles exactly this pattern.

## Tests
- `npm run test -w @s47/media`: 33 Vitest tests (Node). They cover SHA-1, fingerprint, LRU, sinks, the encoder ladders, presets and file names, BS.1770 against the spec coefficients and a −20 dBFS reference tone, the QC detectors, safe zones, the handle check, peaks and their cache, resampling, WAV, the ffmpeg argument builders and the worker RPC.
- `npm run test:browser -w @s47/media`: real Chromium 158 through Playwright, bundled with Vite. It takes about 9 s and is checked against ffmpeg/ffprobe:
  - A 2 s project exports to h264 1080x1920, 30/1, 60 frames, with AAC at 48 kHz stereo. Pixels and tone RMS are verified.
  - Forcing `canEncodeAudio` to false activates the AAC fallback (WASM AAC).
  - The ffmpeg.wasm fallback produces h264 + AAC.
  - Cancelling an export gives an AbortError and calls `sink.abort`.
  - Probe works through Blob and through UrlSource with Range.
  - The frame provider matches ffmpeg frames at 0.5, 1.5, 3 and 4.5 s in both modes. Exact frames at cut boundaries, out of order, before the start and past the end. A sequential walk of 31 frames. Playback uses one iterator. 30 concurrent scrubs resolve, the newest one is exact, and 24 stale ones are skipped.
  - Thumbs: 10 frames through the worker.
  - Waveform: peaks at every beat, onsets equal the 32 kicks and hats, and the `decodeAudioData` fallback is checked.
  - QC finds the black run at [2, 3] s in `black1s.mp4`, and its loudness equals ffmpeg's.
- `npm run typecheck -w @s47/media`.

## Known limits
- Headless Chromium on Linux has no native AAC encoder, so every web export there uses the WASM AAC encoder. Android and Windows normally use their native encoder. `ExportResult.audio.encoder` reports which one ran.
- WebCodecs has no peak-bitrate control. `maxBitrate` is used only by the ffmpeg paths. WebCodecs exports use VBR at `videoBitrate`, and size caps are met through `fitBitrateToSize`.
- Untagged SD H.264 (no colour metadata) is converted to RGB by Chromium with its own default matrix. On saturated colours it can differ from ffmpeg's BT.601 by about 10–15 RGB levels. Phone footage is tagged and is not affected.
- Sources whose first timestamp is well above 0 (some MPEG-TS files) keep absolute timestamps. `srcTime` below the first frame shows the first frame; the media is not re-based to 0.
- The `decodeAudioData` waveform fallback reads the whole file into memory and resamples to 48 kHz. It runs only when WebCodecs cannot decode the codec, and only in window scope.
- The QC safe-zone check uses layer anchor points unless the caller passes a `measure` callback from the text/render packages, which gives real text boxes.
- Sidecars (SRT/VTT/chapters/cover) are not written here. They belong to the text package and the app's export dialog.
