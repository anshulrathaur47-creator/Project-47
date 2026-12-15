# Studio47: Build Brief (v1.0, 2026-12-15)

Studio47 is a personal, offline-first AI video editor for 9:16 Hindi/Hinglish short-form work. It ships from one TypeScript codebase to **Android (Capacitor APK)** and **Windows (Electron)**. The Claude assistant is an optional online layer that uses the user's own API key. Every feature must also work without it.

**House defaults** come from the user's CLAUDE.md and are baked into `ProjectDefaults`:
- Output: 1080x1920, 30 fps, H.264 + AAC MP4, CRF-like quality with a maxrate cap, files under 100 MB.
- Export name: `YYYY-MM-DD_<project>_vN.mp4`.
- Handle watermark: `@anshul_rathaur47`.
- Song reels: lyrics only, Devanagari, word by word, lower third, key words coloured, kept clear of the face and of the IG bottom 420 px.
- Transitions are varied and never repeat back to back. Each one gets directional motion blur and an auto SFX.
- Cuts snap to beats and Whisper/ASR word timings.
- A keyword→sign dictionary is on: दिल→heart, दर्द→breaking heart, देख→eye, ख्वाब→dream bubble.

---

## 1. Feature list by module (v1 = first shippable; L = later)

### 1.1 Media library
- v1:
  - Import video, audio, images and fonts through `<input type=file>` (Android photo picker, no storage permission on 13+) or the Electron dialog.
  - Probe with the mediabunny `Input`.
  - Proxy-free decode through `CanvasSink`.
  - Thumbnails (270x480 filmstrip) and waveform peaks, both made in a worker.
  - Bins: Video / Audio / Images / SFX / Music / Fonts / Brand.
  - Bundled CC0 library: 250 SFX (6 MB, re-encoded to Opus at about 2.5 MB) and 3 beds (sad-piano 70, lofi 82, masti 120 bpm).
  - Tag search, a port of `sfx.py` local search.
  - Brand Kit: handle, colours, logo.
- L: Openverse online search, Figma import, and a per-asset "Media Finder" that combines TTS, cutouts and generators.

### 1.2 Multi-track timeline
- v1:
  - Unlimited tracks of kinds `video | audio | text | overlay | adjustment`.
  - Edits: magnetic main track, ripple / insert / overwrite, blade (split), trim with roll/slip/slide, J/L cuts (audio-lead handles), speed 0.1–8x, reverse, freeze frame.
  - Snapping to playhead, clip edges, beats, downbeats, word boundaries and markers.
  - Markers, keyframes on any numeric param (linear / bezier / spring / hold easing), groups and compound clips.
  - Undo/redo through the command pattern, including "Undo AI turn" as one atomic batch.
  - Transcript view where deleting words cuts the video.
- L: Multicam by audio cross-correlation, scene-assembly take grid, version snapshots and an A/B compare.

### 1.3 Preview compositor
- v1:
  - WebGL2 compositor running on an OffscreenCanvas in a worker.
  - The same evaluate→draw path serves preview and export (§2.4).
  - Preview at 1/2 resolution (540x960) with an auto-drop to 1/4. Export always at full resolution.
  - Safe-zone overlays: IG Reels UI, top 220 px, bottom 420 px, right 12%.
  - Fullscreen, loop region, JKL shuttle, frame step.
- L: Scopes (waveform, vectorscope), A/B wipe compare.

### 1.4 Text, captions and lyrics
- v1:
  - Caption data model `{text,startMs,endMs,confidence}` with pages grouped by `combineMs`.
  - Word-by-word reveal, karaoke fill, key-word colour, emoji stickers.
  - Face-dodge placement using the face box from AI.
  - Shaping: Devanagari shapes natively in Chromium Canvas2D (HarfBuzz is built into Chromium), so harfbuzzjs is not needed in v1. Bundle Noto Sans/Serif Devanagari, Mukta, Baloo 2, Rozha One and Kalam.
  - **Lyric mode**: paste lyrics, then fuzzy-align them to ASR words (character-level DP on romanised consonant skeletons that map both Urdu and Devanagari output to Latin). This ports `make_props.py` and also fixes Omnilingual's Urdu-script drift.
  - LRC and SRT import/export.
  - Keyword→sign dictionary that auto-drops an overlay sticker on the matched word.
  - Text presets (§1.9).
  - SRT/VTT export.
- L: Dual-subs translation model (NLLB/Opus-MT), TTML, SDH validator (42 chars x 2 lines, ≤20 cps, 0.833–7 s), OCR.

### 1.5 Transitions
v1 ships these 14, ported from ui-explainer-reel `TrType`, phone-wall-reel and the Viprasol engine:

| id | len (s) | notes | auto SFX |
|---|---|---|---|
| `whip` | 0.42 | 1D directional Gaussian blur, 64 taps max, offset up to 1.2W, direction L/R/U/D | whip-pan |
| `zoom-through` | 0.55 | scale 1→3.2 with overshoot 1.06, bloom 0.6 | whoosh-deep + boom |
| `cube-flip` | 0.62 | 3D `rotateY` 90° with perspective 1200 px | whoosh-fast |
| `swipe-up` | 0.45 | vertical push with motion blur | whoosh-soft |
| `push` | 0.45 | direction param | whoosh-soft |
| `iris` | 0.5 | circle clip 0→125%, ease-out cubic, shutter flash 2 frames | camera-shutter + sparkle |
| `shutter` | 0.35 | horizontal blades | camera-shutter |
| `flash-white` | 0.2 | | pop |
| `dip-black` | 0.6 | | none |
| `crossfade` | 0.5 | | none |
| `glitch` | 0.3 | RGB split + block displacement | glitch |
| `light-leak` | 0.6 | | swoosh-reverse |
| `luma-wipe` | 0.5 | | none |
| `zoom-blur` | 0.4 | radial | whoosh-fast |

- `TransitionPlanner` cycles `TR_CYCLE` so the same id never appears twice in a row. A per-template `maxKinds` limit is honoured.
- Each transition also gets a settle wobble of 0.15 s on the incoming clip.
- L: ink-blot, paper-tear, film-burn, shape-match-cut, brush wipe.

### 1.6 Effects, colour and LUT
- v1:
  - Colour: exposure, contrast, saturation, temperature, tint, lift/gamma/gain, curves, HSL.
  - Finishing: vignette, grain, sharpen, letterbox (2.39:1 and 10% bars), blur, gaussian/directional/radial blur, chroma key, pixelate, duotone, CRT scanlines, halation.
  - **Look library**: the 39 looks from `luts.py`, ported as GLSL math (0 bytes): portra, kodak-2383, ektachrome, fuji-eterna, fuji-velvia, cinestill-800t, kodachrome, bleach-bypass, cross-process, golden-hour, blue-hour, moody, high-key, low-key, desert, nordic, horror-green, dreamy, finance-navy, indian-wedding, wedding-pastel, day-for-night, infrared, selective-red, matrix, teal-orange-pro, clean-commercial, documentary-natural, music-video-neon, sepia, two-strip, cyberpunk, vintage-70s, 90s-camcorder, sunset, cool-corporate, food-pop, real-estate-bright, gaming-vivid. Each has an intensity of 0–1 and a skin-protect mask (hue band 0–50°, sat > 0.15).
  - Log→709 conversions: S-Log3, V-Log, C-Log3, Apple Log, F-Log.
  - .cube 3D LUT import, uploaded as a 33³ 3D texture.
  - Ken Burns, zoom punch, camera shake.
  - Overlay elements ported from Viprasol engine.js components: counter, bars, lowerthird, titlecard, progress, ticker, rec, burst, stars, timer, chat, notification, callout, arrow, scribble, equalizer, socialpost, checklist, steps, quote, lightleak, grain, vignette, letterbox.
- L: Film Looks shader stacks (watercolour, ukiyo-e, impasto, satellite HUD, teardown) written fresh from the Lemo MIT demo code. The STYLE.md texts are not used. Auto shot-match is also L.

### 1.7 Audio
- v1:
  - WebAudio mix graph: per-clip gain and fade, per-track gain, pan and mute/solo.
  - 30 ms fades at every cut.
  - **Ducking**: sidechain from VAD/RMS, music −12 dB under speech, attack 80 ms, release 300 ms.
  - EBU R128 loudness meter and normalise. Targets: −14 LUFS for IG/YT, −16 for podcast, −24 for ASMR. True-peak limiter at −1 dBTP.
  - **Beat detection**: spectral flux (STFT 1024/512 Hann, log magnitude, adaptive threshold = moving median 0.1 s × 1.5 + δ, minimum gap 70 ms). Tempo by autocorrelation over 60–180 BPM, then an Ellis DP beat grid. Downbeat = the phase with the most low-band (<150 Hz) energy every 4 beats. A tap-tempo override handles octave errors.
  - **Silence cut**: 20 ms RMS frames. Enter silence below max(−45 dBFS, floor + 6) and exit at −40, minimum length 350 ms, pad 80 ms, snap to zero crossings.
  - **Filler cut** from ASR words. List: um, uh, matlab, haan, like, basically, toh.
  - Noise reduction with RNNoise (`@shiguredo/rnnoise-wasm`).
  - **Procedural SFX synth**: a port of `make_sfx.py` to OfflineAudioContext (whoosh, riser, boom, pop, ding, shutter, heartbeat, glitch) with seeded variations.
  - SFX auto-cue from transitions and templates.
- L: GTCRN enhancement, beds from the synth (drum patterns by bpm), stems export, vocal separation.

### 1.8 Offline AI
| Tool | v1? | Engine |
|---|---|---|
| ASR + word timestamps (hi/en/Hinglish) | v1 | sherpa-onnx 2.0.4 with the Omnilingual 300M CTC int8 model, native on both platforms; Silero VAD chunks of 30 s or less |
| Auto captions / lyric align | v1 | ASR + aligner (§1.4) |
| Auto-reframe 16:9→9:16/1:1/4:5 | v1 | MediaPipe BlazeFace short (pose-lite fallback) every 3rd frame at 320 px width, One-Euro smoothing, 5% dead zone, reset at scene cuts, output as crop keyframes |
| Background removal / person matte (text-behind-person) | v1 | MediaPipe selfie_segmenter (portrait) / landscape, 3 px feather, temporal EMA α 0.6. Multiclass 16 MB as an optional download |
| Scene-cut detection | v1 | HSV histogram 16x4x4 on 160x90 frames at 12 fps analysis, chi-square, adaptive threshold mean + 3σ over 1 s, floor 0.35, minimum shot 0.4 s, plus a fade-to-black luma test |
| Beat / silence / filler | v1 | §1.7 |
| Highlights (Clip Miner, heuristic) | v1 | Segments 20–60 s snapped to sentence ends, scored as 0.35·hook keywords + 0.25·RMS energy + 0.2·speech density + 0.2·completeness |
| Director (analyse → recommend template) | v1 | Rule router: speech? faces? BPM? screen recording? orientation? → template + look + caption preset |
| Hindi TTS | L (v1.1) | sherpa-onnx Piper hi_IN (pratham / priyamvada / rohan, 67 MB each). Kokoro hf_alpha as a desktop sidecar later |
| Copy-this-style (analyze_style port) | L | Cut detection + palette k-means + beat rate → `style.json` → preset |
| Local LLM | L | Not verified; Claude covers the reasoning when online |

### 1.9 Templates and style presets (derived from skills)
Every preset is data registered in the registries (§2.3). Coordinates are for a 1080x1920 frame. y% is measured from the top.

**Caption styles (`CaptionStyle` registry), v1 unless marked L:**
| id | font / size / weight | words/page | y | anim | colours | extras |
|---|---|---|---|---|---|---|
| `lyric-devanagari` **(default for song reels)** | Noto Sans Devanagari 72/800 | 1–4, by line | 74% (lower third, clear of bottom 420 px) | word-by-word maskUp 120 ms | white, key #FFD23F, next line 40% | sign stickers on dictionary hits, beat pulse 1.04 on chorus |
| `halo-cut` (default talking head) | Montserrat 900 84 upper | 2–3 | 70% | pop-in | active #FFE14D ×1.08, key #7CF7FF | zoom punch 1.14 every 2.4 s, hold 1.1 s, pop SFX 0.35 |
| `bold-bounce` | Montserrat 900 112, 8 px black stroke | 2 | 10–85% band | spring 0→1.15→1 in 180 ms | active #3CFF5A, key #FFE600 | emoji stickers, snap zoom 1.0↔1.12 every 2 s |
| `chaos-stack` | Lilita One 130 upper, outline | ≤3 | 55% | bounce | #B6FF00 / #FF3DCB | snap zoom 1.25 for 0.7 s every 1.2 s + boom 0.35, white flash, emoji burst 🔥💀😂 |
| `minimal-mono` | Inter 500 50 lower | 4–6 | 80% | upcoming words 35% | white | 3% push, faded grade, no SFX |
| `stacked-lowercase` (reel-editor) | Inter Tight Bold lower + script accent | 1–3 lines stacked | chest-to-navel | build-up | #9AFFD4 / #2EE59D | push 1.06–1.2, red X on negatives |
| `dual-subs` | Noto Devanagari/Inter 66 + second line 44 | 4 | 64% / 74% | karaoke | active #FFD23F | manual translation line (model is L) |
| `highlighter` | Lexend 54/700 | 4 | 74% | karaoke + swipe | marker #F5E663 | note card #FFFDF4 |
| `terminal` | JetBrains Mono 700 52 | type-on | 72% | typewriter + caret | #39FF14, chips #00E1FF | key-click SFX |
| `comic-panel` | Bangers 76 in a bubble, 6 px outline | 3 | 68% | pop | POW #FFE400 / #E8202A | halftone, boom |
| `paper-cut` | Gochi Hand 76 on paper strip ±3° | 4 | 70% | karaoke | #FF4D2E / #2E7DFF | stickers every 2.8 s |
| `sticker-pop` | Fredoka 700 72 | 3 | 72% | pop | #FF6B6B / #4D96FF | die-cut stickers every 2.4 s, held 1.6 s |
| `news-desk` | Roboto Condensed 800 50 boxed | line | above ticker | slide | #D7141A / #0E1B2E | ticker 120 px/s, LIVE chip; Media Times branding only here |
| `editorial-cards` | Inter Tight 800 74 #111 | word-land | 74% | land | key circle #E4572E | paper bg #F4EFE6, tilted card ±3° |
| `neon-marquee` | Inter 800 54 chip + Instrument Serif italic key | 2–3 | 72% | blur-in | #3D6BFF marquee, #D4FF3A bar | Devanagari fallback Baloo 2 |
| `glass-ribbon` | Inter 600 58 + serif key | 3 | 72% | fade-rise | ribbon #B78CFF→#6B3BFF | glass cards |
| `glow-cutout` | Inter/Mukta 48/700 in a pill | 2–3 | 76% | karaoke | active #F5B942 | needs matte |
| `y2k-chrome` (L) | Nunito 900 58 pill | 3 | 74% | pop | #FF7AD9 / #7AE7FF | chrome word Rubik Mono One |
| `swiss-poster` | IBM Plex Mono 40 + Archivo 900 headline | 4 | 80% | fade | #E30613 bar at x=40 | headline behind person |
| `grid-stage` | Inter 800 40 upper | 3 | 83% | pop | dot #D4FF3A | Anton 360 behind head |
| `depth-type` | Inter 800 58 + Anton 420 behind head | 4 | 82% | spoken bright / rest 40% | #F3E9D2 / #FFB800 | needs matte |
| `doc-real` | IBM Plex Sans 500 42 lower | ≤7 words / 40 chars | 80% | karaoke | white soft shadow | location tag |
| `cinematic-phone` | Cormorant Garamond 500 48 | line | 82% | fade | white | letterbox 2.39 |
| `kids` (L) | Baloo 2 Bold 96 upper | 1–4, ≤12 cps | 45% | karaoke fill | bright | flash-safety check |
| `clean` | Inter 600 44 sentence case | ≤8 words, ≤17 cps, 2 lines | 85% | none | white on 60% box | for SRT parity |

**Templates (`Template` registry).** Each one is a function that builds tracks, clips, effects, a transition plan and SFX cues from inputs. All are v1 unless marked L:
- **Song reels.** `spotify-lyrics`: now-playing card, lyric scroll with word glow, beat bars at y 1480–1590, accent auto-extracted from the cover (default #ff4f9a), handle watermark. `lyric-story`: the user's main format. Story beats per lyric line, a camera-angle cycle wide → CU → low → dutch 8° → feet, sign stickers, and varied transitions on beats. `lyric-card`. `devotional`: ASL 6–20 s, 1–1.5 s dissolves only, warm golden grade, diya frame.
- **Talking head.** `retention-edit` (hook by 1.5 s, ASL 1.5–3 s, halo-cut, clean-commercial 0.7, grain 4), `hook-lab` (0 s flash + boom + 30% snap zoom, red circle #FF2D2D at 0.4 s, hook box Inter 900 76), `split-screen` (caption seam y=918), `split-proof` (seam pill Inter 900 62, keys #3DFF8F, numbers #FFD43D), `explainer-panel`, `behind-me` (matte, chest words y=1105, profile card y=1235), `glow-cutout`, `poster-pop`, `neon-marquee`, `grid-stage`, `glass-ribbon`, `depth-type`, `frame-studio` (cream #F3EDE2, Fraunces 800), `soft-gradient`, `story-cards`, `trial-3-variants` (caption_top 1400 / 1260 / 1330), `quote-card`.
- **Music/beat.** `beat-montage` (cut every 1/2/4 beats by section), `travel-cinematic` (teal-orange-pro, max 2 transition kinds), `lookbook`, `fitness`, `trailer` (acts 3–5 s / 2–3 s / 0.5–1.2 s, silence 0.7 s before the drop), `event-recap`, `kinetic-type` (Archivo Black 90% W, stagger 0.035 s, accent #FF2BD6).
- **Generators with no footage.** `event-promo`, `growth-graph` (8 px line, Inter 900 200 counter), `logo-sting`, `countdown`, `testimonial-card`, `before-after` (wipe at y=32%, ding at 1.0 s), `news-desk`.
- **Later (L):**
  - Long form: `chapter-pro`, `podcast`, `vlog`.
  - Wedding: `shaadi-film`, `wedding-highlight`.
  - Other genres: `ad-ladder`, `ugc-ad`, `product-demo`, `tier-list`, `data-story`, `micro-drama`.
  - 3D: `story-3d` (port of the R3F story3d kit), `what-if-3d`, `voxel-build`, `kurzgesagt`, `map-route`, `exploded-view`, `low-poly-ps1`, `stick-figure`, `dan-koe-tree`.
  - Painted: `watercolour-paint`.

**Platform export presets:** `reels_1080x1920_30` (default), `shorts`, `tiktok`, `whatsapp_status` (<16 MB / 30 s), `yt_1080p`, `square_1080`, `4x5_1080x1350`. 60 fps is optional.

### 1.10 Claude assistant (online, optional): v1
- Uses the user's key, called directly from the app with `@anthropic-ai/sdk@1.21.0` and `dangerouslyAllowBrowser: true`. CORS was verified.
- Model `claude-opus-5-5` by default with adaptive thinking and effort `medium`. The user can pick sonnet-5-5 or haiku-5-5 instead.
- Request layout and caching:
  - 21 tools in a frozen order (16 mutating + 5 read-only, listed below).
  - Cached system block with the house style.
  - Cached skill index (about 17K tokens, 1 h TTL, frozen per app version).
  - The newest user turn carries the top 3 retrieved skill docs from local MiniSearch, the PSF v1 project state and the user text.
- Tools:
  - Mutating: add_clip, trim, split, delete_clips, move_clip, add_text, auto_captions, apply_preset, add_transition, set_color_grade, cut_silences, beat_sync, reframe, export.
  - Read-only: get_transcript, get_beats, search_skills, get_skill_doc, list_assets.
  - Tools validate input with Ajv, apply edits to a staging copy, show a diff card and commit as one undo batch.
- Streaming UI, plus a cost meter that uses `usage` and an optional monthly cap.
- `tool_choice: auto` only. No prefill and no temperature.
- Key storage: Electron `safeStorage` on Windows; Android Keystore through a secure-storage plugin.
- An offline **command palette** works without Claude: Hinglish keyword parser → the same tool functions.

### 1.11 Export: v1
- WebCodecs through mediabunny `CanvasSource` + `AudioBufferSource` (OfflineAudioContext mix), muxed as `Mp4OutputFormat`.
- Uses `StreamTarget` so chunks go straight to disk.
- `canEncodeVideo('avc')` / `canEncodeAudio('aac')` probes. If AAC is missing, `registerAacEncoder()` is called.
- Android retry ladder: prefer-hardware → 1088 alignment → ffmpeg.wasm single-thread.
- Electron: native ffmpeg (BtbN win64-gpl-shared) for HEVC/ProRes/NVENC/QSV/AMF, and as a fast path.
- Sidecars: SRT, VTT, chapters.txt and a cover thumbnail.
- QC report: black frames, silence, clipping, loudness, captions outside safe zones.
- Bitrate: 1080x1920 at 30 fps → 10 Mbps target, 14 Mbps maxrate. 60 s of video comes to about 80 MB, under 100 MB.
- L: Platform pack batch, hand-off EDL/FCPXML/OTIO, alpha WebM, accessibility pack.

### 1.12 Projects and autosave: v1
- Project JSON with schema version and migrations.
- Autosave 1.5 s after the last command, plus a crash-recovery journal.
- Immutable snapshot on each export (`v001`, `v002`, …).
- Media is referenced by a handle (OPFS path, content URI or fs path) plus a fingerprint for relinking.
- Project export/import as `.s47` (zip: JSON + optional media).
- L: Notes, A/B review and an automatic changelog.

---

## 2. Architecture

### 2.1 Repo layout (npm workspaces; each package is owned by exactly one work package)
```
studio47/
  package.json  tsconfig.base.json  vitest.workspace.ts  .npmrc
  packages/
    core/          WP01  model types, commands/undo, registries, frame clock, easing/spring, evaluate()
    platform/      WP02  StorageAdapter, NativeBridge, SecretStore (web/capacitor/electron impls)
    media/         WP03  import/probe/decode/thumbs/waveform, ExportPipeline
    render/        WP04  WebGL2 compositor, RenderGraph executor, Player, render worker
    text/          WP05  caption engine, text layout, lyric aligner, LRC/SRT, sign dictionary, CaptionStyles
    transitions/   WP06  Transition plugins + planner + SFX auto-cue
    effects/       WP07  Effect plugins (colour, 39 looks GLSL, LUT, FX), overlay Elements
    audio/         WP08  mix graph, loudness, ducking, beat/onset, silence, RNNoise, SFX synth, library search
    ai/            WP09  AiTool plugins: asr (bridge), reframe, segment, scenecut, highlights, director
    presets/       WP10  Template plugins + preset JSON + skill-index builder
    assistant/     WP11  Claude client, tool schemas, PSF serializer, MiniSearch retrieval, cost meter
    assets/        WP10  fonts/, sfx/, music/, brand/ (generated manifest.json)
  apps/
    web/           WP12  Vite React UI shell (timeline, inspector, panels, player) - the single UI
    desktop/       WP13  Electron main/preload/utilityProcess, ffmpeg + sherpa-onnx-node, electron-builder
    android/       WP14  Capacitor config, native android project, Kotlin Sherpa plugin, Gradle signing
  tools/           shared scripts: build-luts, build-skill-index, fetch-models.sh, patch-nsis.cjs
  models/          (git-ignored) downloaded at build time by tools/fetch-models.sh
```

Rules:
- Packages import each other only through `@s47/<pkg>` public `index.ts` exports.
- Only `@s47/core` types are shared, so every other package depends on `core` and nothing else is assumed.
- UI-free packages must not import React. The exception is `apps/web`.

### 2.2 Core data model (`packages/core/src/model.ts`, frozen by WP01 exactly as below)
```ts
export type Id = string;                 // nanoid(8)
export type Sec = number;                // seconds, timeline time
export type Hex = `#${string}`;

export interface Project {
  schema: 1; id: Id; name: string; createdAt: number; updatedAt: number;
  format: { width: number; height: number; fps: number; aspect: '9:16'|'16:9'|'1:1'|'4:5' };
  defaults: ProjectDefaults;
  assets: Record<Id, Asset>;
  tracks: Track[];                        // index 0 = bottom
  markers: Marker[];
  analysis: Record<Id, AssetAnalysis>;    // keyed by asset id
  brand: BrandKit;
  version: number;                        // export counter for _vN
}
export interface ProjectDefaults {
  handle: string; captionStyle: string; transitionCycle: string[];
  safeZone: { top: number; bottom: number; right: number };  // px: 220, 420, 130
  loudnessLUFS: number; export: ExportSettings;
}
export interface Asset {
  id: Id; kind: 'video'|'audio'|'image'|'font'|'lottie';
  name: string; uri: MediaRef; duration?: Sec; width?: number; height?: number;
  fps?: number; hasAudio?: boolean; fingerprint: string; bundled?: boolean;
}
export type MediaRef = { scheme: 'opfs'|'content'|'file'|'bundled'|'blob'; path: string };

export type TrackKind = 'video'|'audio'|'text'|'overlay'|'adjustment';
export interface Track { id: Id; kind: TrackKind; name: string; clips: Clip[];
  muted?: boolean; solo?: boolean; locked?: boolean; hidden?: boolean; gainDb?: number; magnetic?: boolean; }

export interface ClipBase {
  id: Id; start: Sec; duration: Sec;     // timeline placement
  effects: EffectInstance[];
  transform?: Transform;                  // keyframeable
  opacity?: Param<number>; blend?: 'normal'|'screen'|'multiply'|'add'|'overlay';
  transitionIn?: TransitionInstance;      // transition owned by the INCOMING clip
  link?: Id;                              // A/V link group
  meta?: Record<string, unknown>;
}
export interface MediaClip extends ClipBase { type: 'media'; assetId: Id; in: Sec; speed: number;
  reverse?: boolean; freezeAt?: Sec; gainDb?: Param<number>; fadeIn?: Sec; fadeOut?: Sec;
  crop?: Param<Rect>; matte?: 'none'|'person'|'invert-person'; }
export interface TextClip extends ClipBase { type: 'text'; text: string; styleId: string;
  styleOverrides?: Record<string, unknown>; words?: Word[]; lang?: 'hi'|'en'|'hinglish'; keyWords?: string[]; }
export interface CaptionClip extends ClipBase { type: 'captions'; sourceAssetId?: Id; styleId: string;
  cues: Caption[]; mode: 'word'|'line'|'karaoke'; }
export interface ElementClip extends ClipBase { type: 'element'; elementId: string; props: Record<string, Param<unknown>>; }
export interface SceneClip extends ClipBase { type: 'scene'; sceneId: string; props: Record<string, unknown>; } // 3D/procedural (L)
export type Clip = MediaClip | TextClip | CaptionClip | ElementClip | SceneClip;

export interface Word { w: string; t: Sec; e: Sec; conf?: number; key?: boolean; sign?: string }
export interface Caption { text: string; startMs: number; endMs: number; timestampMs?: number; confidence?: number; words?: Word[] }
export interface Line { start: Sec; end: Sec; text: string; words: Word[] }

export interface Transform { x: Param<number>; y: Param<number>; scale: Param<number>; rotation: Param<number>;
  anchorX?: number; anchorY?: number; rotX?: Param<number>; rotY?: Param<number>; }
export type Rect = { x: number; y: number; w: number; h: number };   // normalised 0-1

export type Easing = 'linear'|'hold'|'easeIn'|'easeOut'|'easeInOut'|'back'|'pop'|{ bezier: [number,number,number,number] }|{ spring: { damping: number; stiffness: number; mass: number } };
export interface Keyframe<T> { t: Sec /* clip-local */; v: T; ease: Easing }
export type Param<T> = T | { kf: Keyframe<T>[] };

export interface EffectInstance { id: Id; effectId: string; enabled: boolean; params: Record<string, Param<unknown>> }
export interface TransitionInstance { transitionId: string; duration: Sec; params: Record<string, unknown>; sfx: 'auto'|'none'|string }
export interface Marker { id: Id; t: Sec; kind: 'beat'|'downbeat'|'cut'|'note'|'chapter'; label?: string }

export interface AssetAnalysis {
  words?: Word[]; lang?: string; beats?: Sec[]; downbeats?: Sec[]; bpm?: number;
  silences?: [Sec, Sec][]; cuts?: Sec[]; faceTrack?: { t: Sec; box: Rect }[]; loudnessLUFS?: number;
  palette?: Hex[]; peaks?: Float32Array /* not serialised: kept in a cache */;
}
export interface BrandKit { handle: string; colors: Hex[]; logo?: Id; font?: string }
export interface ExportSettings { preset: string; width: number; height: number; fps: number;
  videoBitrate: number; maxBitrate: number; audioBitrate: number; codec: 'avc'|'hevc'; filenamePattern: string }

// Commands (all mutations go through here)
export interface Command { type: string; payload: unknown; label: string }
export interface CommandResult { ok: boolean; changedIds: Id[]; warnings?: string[] }
export interface EditorStore {
  get(): Project; dispatch(cmd: Command | Command[], opts?: { batchId?: string }): CommandResult;
  undo(): void; redo(): void; undoBatch(batchId: string): void; subscribe(fn: (p: Project) => void): () => void;
}
```

`evaluate(project, t): RenderGraph` lives in core. It is pure and deterministic: no timers and no Math.random, only a seeded hash.
```ts
export interface RenderGraph { t: Sec; width: number; height: number; layers: RenderLayer[]; audio?: never }
export type RenderLayer =
 | { kind: 'media'; clipId: Id; assetId: Id; srcTime: Sec; transform: ResolvedTransform; opacity: number; crop?: Rect; matte?: string; effects: ResolvedEffect[]; blend: string }
 | { kind: 'draw'; clipId: Id; pluginKind: 'caption'|'element'|'text'|'scene'; pluginId: string; localT: Sec; props: Record<string, unknown>; transform: ResolvedTransform; opacity: number; effects: ResolvedEffect[] }
 | { kind: 'transition'; transitionId: string; progress: number; params: Record<string, unknown>; from: RenderLayer[]; to: RenderLayer[] }
 | { kind: 'adjustment'; effects: ResolvedEffect[] };
```
Core also provides `frameClock` (`toFrame`, `toTime`), `interpolate(t, [in], [out], ease)`, `spring({frame,fps,config})` and a `Sequence` helper. Together these replace Remotion's API so the user's TSX engines port 1:1.

### 2.3 Plugin registries (`packages/core/src/registry.ts`)
```ts
export interface Registry<T extends { id: string }> { register(p: T): void; get(id: string): T; list(): T[] }

export interface DrawCtx { gl: WebGL2RenderingContext; ctx2d: OffscreenCanvasRenderingContext2D; // scratch 2D canvas -> texture
  width: number; height: number; t: Sec; fps: number; seed: number;
  assets: AssetResolver; fonts: FontLoader; textures: TexturePool; analysis: (assetId: Id) => AssetAnalysis | undefined; faceBox?: Rect }

export interface CaptionStyle { id: string; name: string; tags: string[]; fonts: string[];
  defaults: Record<string, unknown>; schema: JSONSchema;                 // inspector UI is auto-generated
  paginate(words: Word[], opts: Record<string, unknown>): Caption[];      // grouping rules (words/page, cps)
  draw(c: DrawCtx, page: Caption, localT: Sec, props: Record<string, unknown>): void; // into ctx2d
  cues?(page: Caption): SfxCue[]; }                                       // pop SFX etc.

export interface Transition { id: string; name: string; defaultDuration: Sec; sfx: string[];
  schema: JSONSchema; shader: string /* GLSL ES 3.0 fragment, uniforms uFrom,uTo,uProgress,uRes + params */;
  progressEase?: Easing; }

export interface Effect { id: string; name: string; category: 'color'|'look'|'blur'|'stylize'|'distort'|'key'|'finish';
  schema: JSONSchema; passes: { shader: string; uniforms(params: Record<string, unknown>, c: DrawCtx): Record<string, unknown> }[];
  needs?: ('matte'|'face'|'lut3d')[]; }

export interface Element { id: string; name: string; schema: JSONSchema; defaults: Record<string, unknown>;
  draw(c: DrawCtx, localT: Sec, props: Record<string, unknown>): void; cues?(props: Record<string, unknown>): SfxCue[] }

export interface Template { id: string; name: string; tags: string[]; aspect: Project['format']['aspect'][];
  inputs: JSONSchema;                                                     // form fields (lyrics, title, date ...)
  requires: ('words'|'beats'|'faces'|'matte'|'cuts')[];
  build(input: TemplateInput, api: TemplateApi): Command[]; }             // pure: returns commands, never mutates

export interface AiTool { id: string; name: string; offline: true; platforms: ('android'|'windows'|'web')[];
  models: ModelRef[];                                                     // resolved by platform ModelStore
  run(input: AiInput, ctx: AiCtx, signal: AbortSignal, onProgress: (p: number) => void): Promise<AiOutput>; }

export interface SfxCue { t: Sec; sfxId: string; gain: number }
export interface ModelRef { id: string; file: string; bytes: number; sha256: string; bundled: boolean; url?: string }
```
Each package calls `registerAll(registries)` from its `index.ts`. `apps/web` wires them together at boot. Packages never import each other's plugins.

### 2.4 Rendering pipeline (shared by preview and export)
1. `core.evaluate(project, t)` → `RenderGraph`. It is pure and memoised per (projectRevision, frame).
2. `FrameProvider` (media) resolves every `media` layer to a `VideoFrame`:
   - Preview: `CanvasSink` iterators with a look-ahead of 0.5 s and an LRU of 24 frames per asset.
   - Export: exact `VideoSampleSink.getSample(srcTime)`.
3. `Compositor` (render) runs in a **render worker** on an OffscreenCanvas with WebGL2:
   - Per layer: upload texture → crop/transform → effect passes (ping-pong FBOs) → matte → blend.
   - `draw` layers render through the plugin into a pooled 2D canvas, which is then uploaded as a texture. Text is cached per (page, style, frame-bucket).
   - Transitions render both sub-stacks into FBOs, then run the transition shader.
4. Output:
   - Preview: transfer an ImageBitmap to the visible canvas, paced by rAF against the audio clock (`AudioContext.currentTime` is the master clock).
   - Export: `CanvasSource.add(t, 1/fps)` with await backpressure.
5. Audio: `AudioGraphBuilder(project)` builds the same graph for a live `AudioContext` (preview) and an `OfflineAudioContext(2, 48000·dur, 48000)` (export), including the SFX cues collected from transitions, captions and elements.
6. Determinism test: rendering frame N in preview equals rendering it in export, with pixel diff < 1%. This is in CI.

**Workers:**
- render.worker: compositor.
- decode.worker: thumbs and waveform.
- analysis.worker: beats, silence, scene cut, palette.
- vision.worker: MediaPipe in VIDEO mode, GPU delegate falling back to CPU.
- export.worker: owns its own compositor instance and the mediabunny Output.

ASR runs **natively**: Electron utilityProcess or an Android Kotlin thread, called through `NativeBridge.asr()`. All communication uses Comlink-style typed messages and transferables.

### 2.5 Storage
```ts
interface StorageAdapter {
  readProject(id): Promise<Project>; writeProject(p, opts?:{snapshot?:string}): Promise<void>; listProjects(): Promise<ProjectMeta[]>;
  importMedia(file: File|NativeUri): Promise<MediaRef>; openMedia(ref: MediaRef): Promise<Blob|ReadableSource>; // range-capable
  createExportSink(name: string): Promise<WritableSink>;   // chunked writes for mediabunny StreamTarget
  cache: KV;                                               // analysis/peaks/thumbnails
}
interface NativeBridge { platform: 'android'|'windows'|'web';
  asr(req:{ref:MediaRef; lang?:'auto'|'hi'|'en'}): AsyncIterable<{progress:number}|{words:Word[]}>;
  ffmpeg?(args:string[]): AsyncIterable<{progress:number}|{done:true}>;    // windows only
  tts?(text:string, voice:string): Promise<MediaRef>;                       // L
  models: ModelStore; secrets: SecretStore; share(ref:MediaRef): Promise<void>; saveToGallery?(ref): Promise<void> }
```
- **Web/dev:** IndexedDB (projects, KV via `idb`) + OPFS (media copies, exports).
- **Android:**
  - Project JSON and analysis cache: Capacitor Filesystem `Directory.Data`, written in chunks with `appendFile`.
  - Media is **never** read through `readFile`. Use `Capacitor.convertFileSrc(uri)` + fetch with range requests, or File/Blob slices from the picker.
  - Exports: OPFS, then `@capacitor/share` / `@capacitor-community/media` saves to the gallery.
  - Models live in `filesDir/models`.
- **Electron:**
  - The preload exposes an `fs` subset over IPC. Projects go in `%APPDATA%/Studio47/projects`, media is referenced by absolute path, and exports default to `Videos/Studio47`.
  - A custom protocol `s47://` (`protocol.handle`) serves media with range support and sets COOP/COEP for threaded wasm.
  - Models live in `resources/models` (extraResources).
- **Secrets:** Electron `safeStorage`; Android Keystore through a secure-storage plugin; IndexedDB with a warning on web.

---

## 3. Tech choices, versions and build recipes

### 3.1 Stack (pin exact versions)
- Node: 22.23.5 for the workspace, **24.24.0 for `npx cap`**. Get it with `npm i --prefix .tools/node24 node@24` and put its bin first on PATH.
- UI: Vite 8.4.4, @vitejs/plugin-react 6.3.1, React / react-dom 19.3.1, TypeScript 5.x, Zustand (store), Comlink, Ajv 8, MiniSearch 7.2.0, nanoid, idb.
- Test: Vitest, Playwright 1.66.0. Chromium 158 is preinstalled at /opt/pw-browsers.
- Media: mediabunny 1.66.7, @mediabunny/aac-encoder 1.66.7. Fallback: @ffmpeg/ffmpeg 0.12.15 + @ffmpeg/core 0.12.10 (single-thread, Android only).
- Vision: @mediapipe/tasks-vision 1.4.0 with local wasm through `FilesetResolver.forVisionTasks('./assets/mediapipe/wasm')`.
- ASR/TTS/VAD:
  - sherpa-onnx 2.0.4. Electron: `sherpa-onnx-node@2.0.4` (+ `sherpa-onnx-win-x64@2.0.4`), asarUnpack. Android: `sherpa-onnx-2.0.4.aar`.
  - Model: `sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12` (292.6 MB tar.bz2, 365 MB unpacked) + `silero_vad.onnx` (644 KB).
- Audio: @shiguredo/rnnoise-wasm 2025.1.5 and Meyda 5.6.3 (optional features). Beat tracking is our own DSP. Do not use essentia.js (AGPL, stale).
- 3D (L): three 0.x + @react-three/fiber for the story3d port.
- Claude: @anthropic-ai/sdk 1.21.0.
- Desktop: electron 45.7.0, electron-builder 26.18.0, ffmpeg BtbN `win64-gpl-shared`. Pin a dated autobuild tag and drop ffplay: about 197 MB unpacked, 70–90 MB compressed.
- Android: @capacitor/core, cli and android 9.2.0; @capacitor/filesystem 9.0.0; @capacitor/share; @capawesome/capacitor-file-picker 9.0.0; @capacitor-community/media 9.1.0. AGP 9.4.1, Gradle wrapper 9.8.2, JDK 21, minSdk 26, compileSdk/targetSdk 37 (`platforms;android-37.0`), build-tools 36.0.0.
- Licensing guardrails:
  - Do not ship the Remotion runtime; the custom frame clock replaces it.
  - Do not copy code from OpenMontage (AGPL), c0ze or the remotion templates (UNLICENSED), Lemo STYLE.md (CC BY-NC) or RVM (GPL).
  - GSAP is not bundled; the engine easing replaces it.
  - mediabunny is MPL-2.0: fine.
  - ffmpeg GPL builds: fine for a personal app; note it if the app is ever distributed.

### 3.2 Android APK recipe (verified in this container, Capacitor 9.2.0)
```bash
# SDK (once per container; add to tools/setup.sh)
cd /tmp && curl -sO https://dl.google.com/android/repository/repository2-3.xml
Z=$(grep -o 'commandlinetools-linux-[0-9]*_latest.zip' repository2-3.xml | sort -t- -k3 -n -u | tail -1)
curl -sSfO https://dl.google.com/android/repository/$Z
mkdir -p /opt/android-sdk/cmdline-tools && unzip -q $Z -d /opt/android-sdk/cmdline-tools && mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest
export ANDROID_HOME=/opt/android-sdk; S=$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager
yes | $S --licenses && $S "platform-tools" "platforms;android-35" "build-tools;35.0.0" "platforms;android-37.0"
# Node 24 for cap CLI
npm i --prefix .tools/node24 node@24 && export PATH=$PWD/.tools/node24/node_modules/node/bin:$PATH
# Build
npm run build -w apps/web                      # -> apps/web/dist (base './')
cd apps/android && npx cap sync android        # webDir ../web/dist
cd android && echo "sdk.dir=/opt/android-sdk" > local.properties
./gradlew assembleDebug --no-daemon            # ~2 min cold; app/build/outputs/apk/debug/app-debug.apk
# Release (keystore outside git, back it up!)
keytool -genkeypair -v -keystore ~/s47-release.jks -alias studio47 -keyalg RSA -keysize 2048 -validity 10000
./gradlew assembleRelease --no-daemon
BT=$ANDROID_HOME/build-tools/36.0.0
$BT/zipalign -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
$BT/apksigner sign --ks ~/s47-release.jks --out Studio47-release.apk aligned.apk && $BT/apksigner verify --print-certs Studio47-release.apk
```
Config details:
- `capacitor.config.ts`: `appId 'com.anshul.studio47'`, `webDir '../web/dist'`, `android: { minWebViewVersion: 94 }`, `androidScheme 'https'`.
- Manifest:
  - Permissions: `READ_MEDIA_VIDEO/IMAGES/AUDIO`, `READ_EXTERNAL_STORAGE maxSdkVersion=32`, `INTERNET` (Claude only).
  - `<application android:largeHeap="true" android:hardwareAccelerated="true">`.
- `app/build.gradle`: add `implementation files('libs/sherpa-onnx-2.0.4.aar')` and `ndk { abiFilters 'arm64-v8a' }`. This keeps the native libs at about 37 MB.
- Assets in `public/`: the MediaPipe wasm and the core models.
- `release.jks` and `keystore.properties` are git-ignored.

### 3.3 Windows recipe (verified in this container without Wine)
```bash
npm run build -w apps/web
cd apps/desktop && npm i                        # postinstall runs tools/patch-nsis.cjs:
#   sed 's/if ((0, macosVersion_1.isMacOsCatalina)()) {/if (process.env.EB_NSIS_NO_WINE === "1" || (0, macosVersion_1.isMacOsCatalina)()) {/' node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js
bash ../../tools/fetch-ffmpeg-win.sh            # BtbN win64-gpl-shared (pinned tag) -> vendor/ffmpeg-win (no ffplay)
EB_NSIS_NO_WINE=1 npx electron-builder --win nsis portable --x64 --publish never
# -> release/Studio47 Setup 1.0.0.exe (NSIS, with uninstaller) + Studio47 1.0.0.exe (portable)
```
`package.json` `build` block:
```json
{"appId":"com.anshul.studio47","productName":"Studio47",
 "files":["out/**","web/**"],"asarUnpack":["**/node_modules/sherpa-onnx-node/**","**/node_modules/sherpa-onnx-win-x64/**"],
 "extraResources":[{"from":"vendor/ffmpeg-win","to":"ffmpeg"},{"from":"../../models/desktop","to":"models"}],
 "directories":{"output":"release"},
 "win":{"target":["nsis","portable"],"signAndEditExecutable":true,"icon":"build/icon.ico"},
 "nsis":{"oneClick":false,"allowToChangeInstallationDirectory":true},
 "publish":[{"provider":"generic","url":"https://updates.invalid/"}]}
```
- Vite uses `base: './'`.
- The main process loads `s47://app/index.html` through `protocol.handle` and sets COOP/COEP.
- ASR runs in `utilityProcess.fork('asr.js')`.
- ffmpeg is located at `path.join(process.resourcesPath,'ffmpeg','ffmpeg.exe')` and run with spawn. Hardware encoders (`h264_nvenc`, `h264_qsv`, `h264_amf`) are probed with `-encoders`, falling back to libx264.
- The installer comes to about 200 MB with ffmpeg and about 500 MB with the ASR model. Publish it as a GitHub Release asset, never a committed file. It is unsigned, so SmartScreen will warn.

### 3.4 Offline model plan
| Model | Size | Android base APK | Android "full" sideload APK | Windows installer | Optional download |
|---|---|---|---|---|---|
| MediaPipe tasks-vision wasm | 14.8 MB | ✔ | ✔ | ✔ | |
| blaze_face_short_range | 0.23 MB | ✔ | ✔ | ✔ | |
| selfie_segmenter + landscape | 0.5 MB | ✔ | ✔ | ✔ | |
| pose_landmarker_lite | 5.8 MB | ✔ | ✔ | ✔ | |
| face_landmarker (expressions) | 3.8 MB | | ✔ | ✔ | Android lite |
| selfie_multiclass_256 | 16.4 MB | | | ✔ | ✔ |
| silero_vad.onnx | 0.64 MB | ✔ | ✔ | ✔ | |
| rnnoise.wasm | 0.11 MB | ✔ | ✔ | ✔ | |
| **Omnilingual ASR 300M int8** | 365 MB (292 MB bz2) | ✘ (first-run import/download into filesDir) | ✔ (in `assets/models`, copied to filesDir on first run) | ✔ (extraResources) | ✔ |
| Piper hi_IN voice (1) [v1.1] | about 65 MB | | ✔ (pratham) | ✔ | others |
| gtcrn_simple (enhance) [L] | 0.54 MB | ✔ | ✔ | ✔ | |
| Kokoro v1.0 + voices [L, desktop sidecar] | 354 MB | | | | ✔ desktop |
| faster-whisper small int8 [L, desktop quality] | 248 MB + 23 MB wheel | | | | ✔ desktop |

- Model URLs come from `storage.googleapis.com/mediapipe-models/...` and `github.com/k2-fsa/sherpa-onnx/releases/download/...` (both verified). `tools/fetch-models.sh` writes `models/manifest.json` with bytes and sha256.
- Expected sizes:
  - Android lite APK: about 25 MB core (MediaPipe + VAD + fonts/SFX/beds about 10 MB) + 37 MB of arm64 native libs, so **about 75 MB**.
  - Android full APK: **about 440 MB**. This is a personal sideload, so the Play 200 MB limit does not apply.
  - Windows: **about 500 MB** with ASR.
- ffmpeg.wasm (31 MB) goes only into the Android build, behind a lazy import.

### 3.5 Known risks to design around
- Omnilingual ASR can output Urdu script on songs. The aligner must normalise Urdu and Devanagari to Latin skeletons. If no lyrics are given, run an Urdu→Devanagari transliteration table.
- ASR output has no punctuation, so sentence ends come from VAD pauses longer than 0.35 s.
- Android WebCodecs:
  - H.264 is hardware only; probe and use the retry ladder (§1.11).
  - AAC may be missing; fall back to WASM.
  - Watch for yuvj420p full-range tagging.
- Untested on real devices: Windows exe runtime, Android WebView codecs, the Kotlin plugin. WP13 and WP14 include manual device checklists.

---

## 4. Work packages (concurrent; each owns its folders exclusively)

Rules for all work packages:
- The **contract** is §2.2 and §2.3. WP01 commits those files verbatim first, within about 1 hour. Every other WP codes against them and may stub `@s47/core` locally with `vitest` mocks until then.
- No WP edits another WP's folder. Cross-package needs go in a `REQUESTS.md` inside your own folder.
- Every package has `npm run test -w <pkg>` (Vitest) and `npm run typecheck -w <pkg>`.
- Test fixtures come from `fixtures/`, which WP01 owns: `toba_vo_20s.wav` (Hindi), `beat120.wav`, `cuts.mp4` (generated with ffmpeg testsrc plus hard cuts at 1.0, 2.5 and 4.0 s), `face_16x9.mp4`, and `lyrics_toba.txt`.

**WP01: core** · owns `packages/core/`, `fixtures/`, root `package.json`, `tsconfig.base.json`, `vitest.workspace.ts`
- Files: `src/model.ts`, `registry.ts`, `evaluate.ts`, `commands/{clip,track,text,effect,transition,keyframe,project}.ts`, `store.ts` (Zustand, undo/redo, batch), `time.ts` (frameClock, interpolate, spring, easing incl. back/pop/bounce/value-noise, seeded hash), `params.ts` (keyframe resolve), `migrate.ts`, `psf.ts` (compact PSF v1 serializer), `index.ts`, `fixtures/make-fixtures.sh`.
- Implements: all types and registries, `evaluate()`, `EditorStore`.
- Tests:
  - `npm run test -w @s47/core`: split, trim and ripple invariants; undo restores a deep-equal project; `evaluate` gives the same result for the same t; keyframe interpolation golden values; spring matches the closed form; PSF of the fixture project is under 3K tokens (chars/4).
  - `npm run typecheck`.

**WP02: platform** · owns `packages/platform/`
- Files: `src/types.ts` (StorageAdapter, NativeBridge, SecretStore, ModelStore, WritableSink), `web/{idb,opfs,bridge}.ts`, `capacitor/{fs,bridge,secrets,models}.ts` (JS side, calling the plugin `Sherpa` declared in WP14), `electron/{bridge,secrets}.ts` (renderer side of an IPC contract `s47:*` defined in `src/ipc-contract.ts`), `detect.ts`.
- Consumes: core types. Implements: StorageAdapter ×3 and NativeBridge ×3 (web bridge: asr throws `UNSUPPORTED` and points to the native app).
- Tests:
  - Vitest with fake-indexeddb: project round trip, snapshot `v001`.
  - Playwright: an OPFS sink writes 50 MB in chunks with RSS growth under 100 MB.
  - The IPC contract type-checks against WP13's main-process handler (`npm run typecheck`).

**WP03: media** · owns `packages/media/`
- Files: `src/probe.ts`, `frameProvider.ts` (preview LRU + exact export mode), `thumbs.worker.ts`, `waveform.worker.ts`, `export/{pipeline,capabilities,aacFallback,ffmpegWasm,nativeFfmpeg}.ts`, `presets.ts` (export presets, filename `YYYY-MM-DD_<project>_vN.mp4`), `qc.ts`.
- Implements: `FrameProvider`, `ExportPipeline.run(project, compositorFactory, sink, onProgress)`.
- Consumes: the WP04 `Compositor` interface (`render(graph): Promise<void>` on an OffscreenCanvas), the WP08 `buildOfflineMix(project): Promise<AudioBuffer>`, and the WP02 sink.
- Tests (Playwright, Chromium 158):
  - Exporting a 2 s fixture project gives ffprobe `h264 1080x1920 30/1 60 frames`, `aac 48000 2ch`.
  - The AAC fallback activates when `canEncodeAudio` is false.
  - The thumbnail strip of `cuts.mp4` has 10 frames.
  - QC flags a 1 s black segment.

**WP04: render** · owns `packages/render/`
- Files: `src/gl/{context,fbo,texturePool,shaderCache}.ts`, `compositor.ts`, `layers/{media,draw,transition,adjustment,matte}.ts`, `render.worker.ts`, `player.ts` (audio-clock-synced preview, half/quarter res, safe-zone overlay), `text2d.ts` (canvas text cache), `index.ts`.
- Consumes: the Effect, Transition, CaptionStyle and Element registries (from core); `FrameProvider` (WP03 interface type only). Implements: `Compositor`, `Player`.
- Tests:
  - Playwright golden frames: a solid-colour clip with transform/opacity, a two-clip crossfade at progress 0.5 (mean pixel equals the average of the two within ±2), and a matte layer.
  - Determinism: preview path frame 15 equals export path frame 15, diff < 1%.
  - Perf: 3 video layers + captions at 540x960 stay under 20 ms per frame on CI Chromium.

**WP05: text** · owns `packages/text/`
- Files: `src/captionEngine.ts` (pagination by words/page and cps, face dodge, safe zone), `align/{skeleton.ts,lyricAlign.ts,urduTranslit.ts}` (DP alignment, ported from make_props.py), `formats/{srt,vtt,lrc}.ts`, `signs.ts` (keyword→sign dictionary + sticker ids), `styles/*.ts` (every CaptionStyle in the §1.9 table not marked L), `fonts.ts` (font manifest + FontFace loading), `index.ts` (registerAll).
- Tests:
  - Aligning `lyrics_toba.txt` to an ASR word list with 30% Urdu-script tokens gives ≥ 95% of words timed, monotonic, with every timing within ±0.15 s of the gold JSON.
  - SRT/LRC round trip.
  - `halo-cut` paginates to 2–3 words; `clean` gives ≤ 17 cps.
  - Each style's golden PNG at t = 0.5 via Playwright: Devanagari conjunct "वक्त" renders without broken glyphs (glyph-width check against the reference).

**WP06: transitions** · owns `packages/transitions/`
- Files: `src/shaders/*.glsl` (14 v1 transitions from §1.5), `plugins.ts`, `planner.ts` (TR_CYCLE no-repeat, maxKinds, beat snap), `sfxCue.ts`, `index.ts`.
- Consumes: the core `Transition` interface. Exposes `planTransitions(cutTimes, beats, opts) → TransitionInstance[]`.
- Tests:
  - The planner never repeats an id on consecutive cuts over 50 cuts and honours maxKinds = 2.
  - Every shader compiles in WebGL2 (Playwright).
  - progress 0 gives the from-frame and progress 1 gives the to-frame (diff < 1%).
  - Each transition emits its SFX cue at the right offset.

**WP07: effects** · owns `packages/effects/`
- Files:
  - `src/color/{basic,curves,hsl,logTo709}.ts`
  - `looks/` (39 looks as GLSL uniform sets, written fresh from the `luts.py` math, plus a skin-protect mask)
  - `lut/cubeParser.ts`
  - `fx/{vignette,grain,sharpen,letterbox,blur,dirBlur,radialBlur,chromaKey,pixelate,duotone,crt,halation,glitch,shake,kenBurns,zoomPunch}.ts`
  - `elements/*.ts` (Viprasol-style overlay elements from §1.6, written fresh as Element plugins)
  - `index.ts`
- Tests:
  - All shaders compile.
  - The `.cube` parser reads a generated identity 33³ cube, and applying it leaves the output unchanged (identity).
  - Look intensity 0 gives the input unchanged.
  - Skin protect: a skin-hue patch shifts < 3 ΔE under teal-orange-pro.
  - Golden PNGs for counter, lowerthird and ticker.

**WP08: audio** · owns `packages/audio/`
- Files: `src/mix/{graph,ducking,fades}.ts`, `loudness/r128.ts` (+limiter), `analysis/{stft,onset,tempo,beatDP,downbeat,silence,fillers}.ts` + `analysis.worker.ts`, `denoise/rnnoise.ts`, `synth/{whoosh,riser,boom,pop,ding,shutter,heartbeat,glitch,beds}.ts` (port of make_sfx.py), `library/{manifest,search}.ts`, `index.ts`.
- Exports: `buildOfflineMix`, `buildLiveMix`, `analyzeAudio`, `cutSilencesPlan`.
- Tests:
  - `beat120.wav` gives a BPM of 120 ±1 (or a 60/240 octave flagged), beat F1 ≥ 0.9 at ±70 ms.
  - Silence detection on a fixture with 3 gaps finds 3 ranges, padded.
  - R128 of a −20 dBFS sine reads −23 ±0.5 LUFS (per spec).
  - Ducking lowers music by 12 ±1 dB during speech.
  - Synth whoosh is deterministic for a given seed (hash equality).
  - Searching "whoosh" returns ≥ 3 entries.

**WP09: ai** · owns `packages/ai/`
- Files: `src/asr/{tool,wordsFromTokens,vadChunk}.ts` (token→word grouping, VAD offsets, calls `NativeBridge.asr`), `vision/{mediapipeLoader,faceTrack,reframe,oneEuro,segment,matteCache}.ts` + `vision.worker.ts`, `scene/{histCut,fade}.ts`, `highlights/clipMiner.ts`, `director/router.ts` (rules → {templateId, captionStyle, look, aspect}), `index.ts` (AiTool registrations: asr, captions, reframe, bg-remove, scene-detect, clip-miner, director).
- Tests:
  - `wordsFromTokens` on a recorded sherpa token/timestamp JSON fixture gives the expected words (`एक`@0.04 …).
  - Scene detection on `cuts.mp4` finds the cuts at 1.0, 2.5 and 4.0 ±1 frame, with no false positives.
  - Reframe on `face_16x9.mp4` keeps the face centre inside the middle 40% of the crop in ≥ 95% of frames, and jitter (mean |Δx|) is < 0.5% W.
  - The director maps the fixture profiles (talking head, song, screen recording) to the expected template ids.

**WP10: presets and assets** · owns `packages/presets/`, `packages/assets/`, `tools/build-skill-index.mjs`, `tools/fetch-models.sh`, `tools/fetch-ffmpeg-win.sh`
- Files:
  - `presets/src/templates/*.ts`: every v1 template from §1.9. Each `build()` returns Commands only.
  - `presets/src/house.ts`: the user defaults, `lyric-story` camera cycle and sign dictionary hookup.
  - `presets/src/exportPresets.json`, `presets/src/index.ts`.
  - `assets/fonts/*` (OFL: Inter, Inter Tight, Montserrat, Poppins, Anton, Archivo Black, Lilita One, Bangers, Fredoka, Lexend, Kalam, JetBrains Mono, Instrument Serif, Fraunces, Cormorant Garamond, IBM Plex Sans/Mono, Roboto Condensed, Bebas Neue, Noto Sans/Serif Devanagari, Mukta, Baloo 2, Rozha One, Gochi Hand, Permanent Marker, DM Sans, Space Grotesk, Unbounded, Orbitron).
  - `assets/sfx/**` (Opus re-encode of the 250 CC0 files), `assets/music/generated/*`, `assets/brand/`, `assets/manifest.json` + `assets/CREDITS.md`.
  - `skills-index.json` (MiniSearch) + `skill-index.txt` (frozen cached system block, one line per skill) built from `~/.claude/workspace` SKILL.md files: names and descriptions only, no CC-BY-NC text.
- Tests:
  - Each template's `build()` on the fixture inputs gives commands that apply cleanly to an empty project (using `@s47/core`).
  - `spotify-lyrics` and `lyric-story` produce a caption track, a ≥ 3-kind transition plan and the handle element.
  - Fonts load and are under 6 MB total. The SFX folder is under 3 MB.
  - `fetch-models.sh --verify` checks sha256 against the manifest.
  - The skill index is byte-identical across two builds (stable sort).

**WP11: assistant** · owns `packages/assistant/`
- Files: `src/client.ts` (SDK, streaming, fallback beta, retries), `tools/schemas.ts` (the 21 tools from §1.10, sorted keys, `additionalProperties:false`, `eager_input_streaming`), `tools/execute.ts` (Ajv-validate → map to Commands / AiTools on a staging store → diff → commit batch), `prompt/{system,cacheLayout}.ts`, `retrieval.ts` (MiniSearch over `skills-index.json` + Hinglish synonym map), `cost.ts`, `offlinePalette.ts` (Hinglish keyword → tool call without the network), `index.ts`.
- Tests:
  - A mocked SSE stream fixture plays through tool_use, then execute, then tool_result in one user message.
  - Invalid JSON gives `is_error: true`.
  - Request bytes for tools and system are identical across 2 turns (cache stability).
  - Retrieval for "gaane ke lyrics word by word" returns `lyric-video` in the top 3.
  - The offline palette "silence kaato" maps to `cut_silences{dry_run:true}`.
  - The cost meter matches the price table.
  - No API key appears in any serialised project or log (grep test).

**WP12: web UI** · owns `apps/web/`
- Files: `src/main.tsx`, `boot.ts` (registerAll of every package, platform detect), `ui/{AppShell,MediaBin,Timeline/*,Inspector (JSON-schema-driven forms),PlayerView,TemplatesGallery,CaptionsPanel,LyricsPanel,AudioPanel,ColorPanel,TransitionsPanel,AiPanel,AssistantPanel,ExportDialog,Settings,ProjectsHome}.tsx`, touch gestures (pinch zoom, long-press drag), Hinglish UI strings `i18n/hi-en.json`, `vite.config.ts` (base `./`, static-copy of the MediaPipe wasm and models, workers as ES modules), `e2e/*.spec.ts`.
- Tests:
  - `npm run build -w apps/web` succeeds and the bundle has no CDN URLs (grep for `cdn.jsdelivr|unpkg|huggingface`).
  - Playwright e2e: import fixture → apply `halo-cut` → split → undo → export a 2 s MP4 that is valid by ffprobe.
  - The layout works at 360x800 and 1920x1080 with no horizontal scroll.
  - Lighthouse offline check: works with the network disabled, except the Assistant panel, which shows offline state.

**WP13: desktop** · owns `apps/desktop/`, `tools/patch-nsis.cjs`
- Files: `src/main.ts` (window, `s47://` protocol with range + COOP/COEP, IPC handlers implementing the WP02 `ipc-contract.ts`), `preload.ts`, `asr.utility.ts` (sherpa-onnx-node OfflineRecognizer omnilingual + VAD; streams progress), `ffmpeg.ts` (spawn, progress parse, HW encoder probe), `secrets.ts` (safeStorage), `electron-builder` config (§3.3), `build/icon.ico`.
- Tests:
  - `node scripts/asr-smoke.mjs fixtures/toba_vo_20s.wav` on Linux with the same addon gives ≥ 30 Devanagari words with monotonic timestamps in under 10 s.
  - `EB_NSIS_NO_WINE=1 npx electron-builder --win nsis portable --x64 --publish never` exits 0, and `7za l` on the setup exe shows `app-64.7z` and `Uninstall Studio47.exe`, plus `resources/ffmpeg/ffmpeg.exe` and `resources/models/model.int8.onnx` in win-unpacked.
  - Manual Windows checklist in the README: launch, import, ASR, export with NVENC/QSV/libx264.

**WP14: android** · owns `apps/android/`
- Files:
  - `capacitor.config.ts`.
  - `android/` (generated, then edited):
    - `app/libs/sherpa-onnx-2.0.4.aar`.
    - `app/src/main/java/com/anshul/studio47/SherpaPlugin.kt`: `@CapacitorPlugin(name="Sherpa")`. Methods: `asr({uri})` runs on a background executor with OfflineOmnilingualAsrCtcModelConfig + silero VAD chunking and returns `{words:[{w,t,e}]}` with progress events through `notifyListeners`; `ensureModel()` copies from assets or an imported file to filesDir.
    - `AndroidManifest.xml` permissions and largeHeap.
    - `build.gradle` (abiFilters arm64-v8a, product flavors `lite` and `full` where `full` adds `assets/models`, signingConfigs from git-ignored `keystore.properties`).
  - `scripts/build-apk.sh` (§3.2 steps, Node 24 on PATH).
- Tests:
  - `bash scripts/build-apk.sh debug lite` produces an `app-lite-debug.apk` under 90 MB, and `apksigner verify` passes.
  - `release full` gives an aligned and signed APK, and `apksigner verify --print-certs` shows `CN=…`.
  - `unzip -l` shows `lib/arm64-v8a/libsherpa-onnx-jni.so` and `assets/public/assets/mediapipe/wasm/vision_wasm_internal.wasm`.
  - A JVM unit test of token→word grouping in Kotlin matches the WP09 fixture output.
  - Manual device checklist: WebView ≥ 94 gate, picker import of a 500 MB video without OOM, ASR on a 60 s clip, export probe ladder, save to gallery.

**Dependency order for integration:**
1. WP01 contract first (hours).
2. WP02–WP11, WP13 and WP14 in parallel.
3. WP12 integrates continuously against package `index.ts` exports.

The final gate is WP12's e2e run plus WP13 and WP14 producing their installers: `Studio47 Setup 1.0.0.exe`, `Studio47-lite.apk` and `Studio47-full.apk`.
