# Studio47 desktop (WP13, Electron for Windows)

Own npm project (not in the root workspaces). Run `npm install` only inside `apps/desktop`.

## What is here

| Path | Job |
|---|---|
| `../../packages/platform/src/ipc-contract.ts` | The contract: `window.s47desktop: S47DesktopApi`, channel map `S47IpcMap`, progress envelopes, error codes. Types only. |
| `src/main.ts` | Window (1440x900, min 360x640, dark, contextIsolation + sandbox, CSP), `s47://app/...` (web UI, COOP/COEP/CORP so `crossOriginIsolated` is true), `s47://media/<encoded abs path>` (Range/206, MIME, 403 for non-media and app secrets/models), every IPC handler (type-checked against `S47IpcMap`, missing channel = compile error), sender-origin check. |
| `src/preload.ts` | `contextBridge.exposeInMainWorld('s47desktop', ...)`; job calls return `{reqId, result}`, progress routed by reqId; strips Electron's error wrapper so messages start with `CODE: `. |
| `src/asr.utility.ts` + `src/asr-core.ts` | utilityProcess: silero VAD -> segments <= 30 s (pad 0.2 s) -> sherpa-onnx OfflineRecognizer (omnilingual 300M CTC int8) -> tokens+timestamps grouped into `Word {w,t,e}`. Keeps the model loaded, killed after 5 min idle. |
| `src/models.ts` + `src/extract.worker.ts` | Model store in `userData/models/asr`: HTTP Range resume, size + sha256 verify, extract (Windows `tar.exe`, else pure JS unbzip2-stream + tar-stream in a worker), atomic staging swap; import from `.tar.bz2`, extracted folder or `silero_vad.onnx`; remove. |
| `src/secrets.ts` | safeStorage (DPAPI) encrypted values in `userData/secrets.json`; never plain text. |
| `src/exportSink.ts` | Random-access `.part` writer (pwrite), fsync + rename on close, `name (2).mp4` on clash; default dir `Videos/Studio47`. |
| `src/ffmpeg.ts` | Optional ffmpeg (userData/ffmpeg, resources/ffmpeg, `$S47_FFMPEG`), HW encoder probe with a real 1-frame encode, `-progress pipe:1` runner, install from folder/zip. |
| `electron-builder.cjs` | appId `com.anshul.studio47`, NSIS (assisted, dir choice) + portable x64, generic dummy publish, web from `$S47_WEB_DIST` or `../web/dist` (placeholder `test-web/` if not built), VAD as extraResource, **no ASR model**. |
| `tools/patch-nsis.cjs` | Idempotent postinstall patch: `EB_NSIS_NO_WINE=1` builds NSIS without Wine. |
| `tools/ensure-win-native.cjs` | Vendors `sherpa-onnx-win-x64@2.0.4` (npm pack) into `vendor/`, copied into the Windows app and asar-unpacked. |
| `tools/fetch-vad.cjs` | `silero_vad.onnx` (643,854 B, sha256 checked) into `vendor/models/`. |
| `scripts/build-win.sh` | Web build (if `../web` has one) + checks + bundle + `electron-builder --win nsis portable --x64` + verifies the native files. |
| `src/httpRange.ts` | Range header parsing for `s47://media` (single range; malformed/multi-range ignored -> 200; unsatisfiable -> 416). |
| `test/unit.mjs`, `scripts/asr-smoke.mjs`, `scripts/models-test.mjs`, `scripts/electron-smoke.mjs` | Tests (below). |

## Design decisions
- **Audio decode for ASR:** WAV is parsed in the utility process. Other formats use ffmpeg only if the user installed it. Otherwise `asr.transcribe` rejects with `NEEDS_PCM` and the renderer decodes (AudioContext/OfflineAudioContext at 16 kHz mono) and sends `wavPcm`. The smoke test exercises both paths.
- **Small installer:** the 292 MB ASR archive is downloaded in-app (or imported). Only `silero_vad.onnx` (644 KB) ships, so an imported archive (which has no VAD) works fully offline. If the bundled VAD is missing, `models.download` fetches it too.
- ffmpeg is not bundled. `S47_BUNDLE_FFMPEG=1` with `vendor/ffmpeg-win/` adds it as `resources/ffmpeg`.

## Commands
```bash
npm install                     # postinstall: patch-nsis + ensure-win-native
npm run typecheck               # tsc (also checks main handlers against the contract)
npm run build                   # esbuild -> out/
npm test                        # unit: word grouping, VAD pad/merge, Range, export sinks, secrets, model edge cases
node scripts/asr-smoke.mjs      # ASR under Node (linux addon) on a 20 s Hindi wav
node scripts/models-test.mjs    # download cancel/resume/verify/extract, bad sha, import, remove
node scripts/electron-smoke.mjs [--packaged] [--asr]   # Xvfb, renderer calls IPC, prints JSON
S47_SKIP_WEB=1 bash scripts/build-win.sh               # Windows installers into release/
```

## Known limits
- Not run on real Windows here: DPAPI, `tar.exe` extraction, NVENC/QSV/AMF probing and the win32 addon loading are only verified by file presence. See the checklist.
- Unsigned: SmartScreen warns ("More info" -> "Run anyway").
- Cold model load reads 365 MB from disk: 1.5 s warm, about 17 s on a cold cache in this container.
- Pure-JS bz2 extraction takes about 60 s; Windows uses the built-in `tar.exe` first.
- Concurrency: model download/import/remove run one at a time; secret writes are serialised; a failed export write poisons the sink (close deletes the `.part` and rejects `IO`). VAD runs synchronously in the ASR process, so a cancel during VAD of very long audio is handled when VAD finishes.
- Very long inputs are held in memory as 16 kHz float PCM (about 230 MB per hour of audio, sent once over IPC for `wavPcm`).
- Chromium still tries `redirector.gvt1.com` once (component updater); it fails harmlessly offline.
- The omnilingual model has no language switch; `lang` is a hint only. Urdu-script output on songs is handled by `@s47/text`.

- Hardening from review: exports only accept media/subtitle/project extensions (no .bat/.lnk/.exe),
  `s47://media` refuses UNC paths and symlinks into the profile, the spellchecker dictionary
  download (redirector.gvt1.com) is off, export sinks are aborted when the page reloads or crashes.
- `build-win.sh` fails if the web build fails, or if `apps/web` exists but has no `dist/`, unless
  `S47_SKIP_WEB=1` / `S47_ALLOW_PLACEHOLDER=1`; it also checks that no ASR model and no Linux addon
  are in the Windows build.
- The ASR smoke's < 15 s limit holds with a warm disk cache (about 3 s). A cold first read of the
  365 MB model on this container's disk takes about 17 s by itself.

## Manual Windows test checklist
1. Install `Studio47 Setup 1.0.0.exe`: choose a folder, desktop + Start shortcuts appear, icon is the violet/pink 47 logo.
2. App opens 1440x900, dark, resizes down to 360x640; placeholder (or real UI) loads from `s47://app/`, `crossOriginIsolated` true.
3. ASR model: Download shows progress; kill Wi-Fi mid-way -> error `NETWORK`; reconnect -> resumes (not from 0); verify + extract finish; status `installed`.
4. Import: pick the `.tar.bz2`, then the extracted folder; both install.
5. Transcribe a Hindi wav (direct) and an mp4 (NEEDS_PCM -> renderer PCM path); words are Devanagari with rising times; Task Manager shows "Studio47 ASR" utility process.
6. Secrets: save a key, restart app, still there; `%APPDATA%\Studio47\secrets.json` has no plain text.
7. Projects in `%APPDATA%\Studio47\projects`, `.bak` on second save, snapshots listed.
8. Export: file lands in `Videos\Studio47`, "Show in folder" opens Explorer with it selected; a second export gets ` (2)`.
9. Video seek in a large mp4 via `s47://media` (Range) is smooth.
10. ffmpeg: install a BtbN win64-gpl-shared folder; `encoders()` lists `h264_nvenc`/`h264_qsv`/`h264_amf` only on matching GPUs; a run reports progress.
11. Portable `Studio47 1.0.0.exe` runs without install and uses the same `%APPDATA%\Studio47`.
12. Uninstall from Settings > Apps: program folder removed, user data kept.
13. Transcribe once, then within 5 min re-import the model folder: the install must succeed (the ASR process is stopped first, so no locked `asr\` folder).
14. Copy `secrets.json` to another Windows user: `secrets.get` rejects with `ENCRYPTION_UNAVAILABLE: cannot decrypt ...` (no crash); `s47://media/` with a `\\server\share\x.mp4` path gives 403.
