# Studio47 Android (WP14)

Capacitor 9.2.0 shell around the web app (`../web/dist`), plus two native Kotlin plugins:

| Plugin | File | What it does |
|---|---|---|
| `Sherpa` | `android/app/src/main/java/com/anshul/studio47/SherpaPlugin.kt` | Offline ASR: sherpa-onnx 2.0.4 + Omnilingual 300M CTC int8 + Silero VAD. Model download (resume, sha256), import, remove, transcribe, cancel. |
| `S47Files` | `android/app/src/main/java/com/anshul/studio47/files/S47FilesPlugin.kt` | Media picker (SAF, persisted grants), range-capable `/_s47_media_/` URLs for the WebView, copy to app storage, export sink (`openWrite` / `appendChunk` / `writeAt` / `closeWrite`), save to gallery (MediaStore `Movies/Studio47`), share sheet, Keystore secrets, device + WebView info. |

The JS contract (types + `registerPlugin` proxies) is `packages/platform/src/capacitor-plugins.ts`. `packages/platform` consumes it; nobody else edits it.

This folder is its **own npm project** (not in the root workspaces). Capacitor's CLI needs Node 24; the build script installs it into `apps/studio47/.tools/node24` when missing.

## Build

```bash
bash scripts/build-apk.sh debug      # -> release/Studio47-<ver>-debug.apk
bash scripts/build-apk.sh release    # -> release/Studio47-<ver>-release.apk (zipalign + apksigner, verified)
```

The script:
1. Uses Node 24 for `npx cap`.
2. Builds `../web` (`npm run build -w apps/web`). If that fails or the web app does not exist, it packages the existing `../web/dist`, or else the placeholder page in `test-web/` (buttons that exercise every native method).
3. Copies the sherpa-onnx AAR (from `/home/user/s47-cache/dl/aar/a.aar`, or downloads it from GitHub) into `android/app/libs/` and checks its sha256.
4. Runs `npx cap sync android` and `./gradlew assembleDebug|assembleRelease`.
5. Release: creates `~/.s47/studio47-release.jks` + `~/.s47/keystore.properties` on the first run (never inside the repo; **back both up**: without them you cannot update the installed app), then `zipalign -P 16` and `apksigner sign` + `verify --print-certs`.

Env knobs: `S47_ABIS=arm64-v8a,x86_64` (emulator build), `S47_SKIP_WEB=1`, `S47_WEB_DIR=test-web`, `S47_KEY_DIR`, `S47_VERSION_CODE`, `S47_WEBVIEW_DEBUG=1` (chrome://inspect).

Gradle can also sign by itself: pass `-Ps47.keystoreProperties=/path/keystore.properties` (or env `S47_KEYSTORE_PROPERTIES`).

## ASR model (not bundled)

The installers stay small. On first use the app downloads (or the user imports):

- `sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12.tar.bz2`: 292,571,207 B, sha256 `cdcd0559…80e5ed`
- `silero_vad.onnx`: 643,854 B, sha256 `9e2449e1…b1fd6`

Both come from `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/`. The download resumes with HTTP Range (partial file kept in `filesDir/models/.partial/`). It checks size + sha256, streams the tar.bz2 through commons-compress into `filesDir/models/asr/omnilingual-300m/` (only `model.int8.onnx`, `tokens.txt` and `LICENSE` are kept), then deletes the archive. It needs ~690 MB of free space during install and 366 MB after. Import accepts the `.tar.bz2`, or `model.int8.onnx` + `tokens.txt` (+ `silero_vad.onnx`) picked together. After that ASR is fully offline.

Transcribe pipeline: MediaExtractor + MediaCodec decode any audio track (mp4/m4a/mp3/wav/...) to 16 kHz mono s16 PCM in a cache file. Silero VAD (threshold 0.5, min silence/speech 0.25 s, max speech 28 s) finds speech. `AsrWordGrouper.planChunks` pads each segment by 0.2 s (never past the midpoint to a neighbour) and splits anything over 30 s. Each chunk is decoded with `OfflineRecognizer` (`OfflineOmnilingualAsrCtcModelConfig`), and tokens become words (`' '`/`'▁'` boundaries, `t` = first token + chunk offset, `e` = next word's `t` or the speech end). If VAD finds nothing (loud music), fixed 28 s windows are used.

## Tests

```bash
cd android && ./gradlew testDebugUnitTest --no-daemon     # JVM, no device
```

- `AsrWordGrouperTest.replaysRealSherpaRun`: replays a fixture recorded from a real sherpa run, `src/test/resources/asr/toba20_fixture.json`. The run used sherpa-onnx-node 2.0.4 with the same model and VAD on the first 20 s of `tobatoba_v2_vo.mp3`, giving 6 VAD segments, 6 chunks and 62 words. The Kotlin chunk plan and words must match it exactly. To regenerate it, use `scripts/asr-fixture/` (run it in a temp dir outside the repo: `npm i sherpa-onnx-node@2.0.4`, then `node make-fixture.js toba20.wav <modelDir> silero_vad.onnx out.json`).
- Edge cases: `' '` vs `'▁'` tokens, empty tokens, padding that must not overlap, a 70 s segment split into three, overlapping VAD output, fixed windows, and monotonic merging.
- The same test also checks that each chunk's words spell exactly the `text` sherpa itself returned (independent of the JS mirror in `scripts/asr-fixture/ref.js`).
- `ResumableDownloadTest`: a real HTTP server on 127.0.0.1 (JDK `HttpServer`): fresh download, resume with `Range: bytes=N-`, a connection cut mid-body, 11 cuts in a row (the retry budget only counts attempts that made no progress), a server that ignores Range (200), a 206 whose `Content-Range` starts at the wrong byte (never appended), a corrupt partial caught by sha256, 404 and wrong-size servers failing fast, an oversized partial, cancel + resume.
- `ModelArchiveTest`: tar.bz2 extraction keeps only `model.int8.onnx`/`tokens.txt`/`LICENSE`/`silero_vad.onnx` by base name; `../` names, symlinks and hard links never escape; sha256 of the whole compressed stream is computed while extracting. Opt-in: `S47_REAL_ARCHIVE=/home/user/s47-cache/dl/dl/omni.tar.bz2 ./gradlew testDebugUnitTest` extracts the real 292 MB archive (≈45 s) and checks its sha256 and file sizes.
- `HttpRangeTest` / `SafeNamesTest`: the `/_s47_media_/` Range parser (closed, open-ended `bytes=N-`, suffix `bytes=-N`, clipped ends, >2 GB offsets, malformed → 416) and file-name sanitising (`../`, `\`, control chars).
- `PcmMixTest`: decoder output down-mix for 8/16/24/32-bit int and float PCM.
- `ResamplerTest`: down-mix + resample to 16 kHz.
- `AppendThroughputTest`: native side of `appendChunk` (base64 decode + buffered write). Measured 292–337 MB/s on the build JVM for 1 MB chunks.

## Export throughput (appendChunk)

The WebView sends export bytes as base64 strings (1 MB raw per call, `S47_APPEND_CHUNK_BYTES`). The native decode + write is not the bottleneck (~300 MB/s on JVM; expect 50–150 MB/s on a phone). The bridge string transfer is what costs time; it can only be measured on a device (checklist step 7). A 1080x1920 30 fps 60 s export is ~40–80 MB, so even 10 MB/s is fine. `@capacitor/filesystem` `appendFile` works too, but it reopens the file on every call; `appendChunk` keeps the stream open between `openWrite` and `closeWrite`.

## Sizes (measured 2026-12-15)

| APK | Bytes | Contents |
|---|---|---|
| `Studio47-1.0.0-debug.apk` (arm64-v8a) | 35,818,036 (34.2 MB) | placeholder web page |
| `Studio47-1.0.0-release.apk` (arm64-v8a) | 34,342,747 (32.8 MB) | placeholder web page |
| debug with `S47_ABIS=arm64-v8a,x86_64` | 68,964,516 (65.8 MB) | adds the x86_64 libraries for the emulator |

Native libraries: `libonnxruntime.so` 22.2 MB and `libsherpa-onnx-jni.so` 7.0 MB for arm64. They are stored uncompressed and 16 KB page-aligned, which Android 15+ requires. The unused `libsherpa-onnx-c-api.so` / `cxx-api.so` are excluded. The real web dist will add its own size (MediaPipe wasm etc.).

## Deviations from BRIEF WP14

- No `lite`/`full` product flavors. The model is downloaded or imported in-app (design decision), so there is one APK. `build-apk.sh` accepts and ignores a trailing `lite`/`full` argument.
- `asr()`/`ensureModel()` from the BRIEF are `transcribe()` and `downloadModel()`/`importModel()`/`modelStatus()` (see the contract file).
- `assets/public/assets/mediapipe/wasm/...` comes from the web build. It is only in the APK once `../web/dist` builds.

## Security notes

- Paths from JS (`path`, `dir`) must resolve (canonical path, so `..` and symlinks are followed first) strictly inside `filesDir`, `cacheDir` or the app's external files/cache dirs. Names from JS or from another app's `DISPLAY_NAME` are reduced to a base name (`SafeNames`).
- The `/_s47_media_/` route only serves app-storage files (same check) or `content://` uris the app already has a grant for, and only on the app's own `https://localhost` origin.
- Secrets: AES-256-GCM with a non-exportable Android Keystore key; only ciphertext is in SharedPreferences. `allowBackup=false` plus `data_extraction_rules.xml` (Android 12+ device transfer) keep app data on the device.
- Release keystore and its passwords live in `~/.s47` (mode 600). The build script refuses a key dir inside the git repo and passes passwords to keytool/apksigner through the environment, not argv.

## Known limits

- No emulator or device here: there is no KVM in this container, so an x86_64 emulator would be impractically slow. Everything native (MediaCodec decode, sherpa JNI, SAF, MediaStore, Keystore, the media route) is **compiled but not run** on Android. Only the pure logic is unit-tested, against a real sherpa run on Linux.
- The `../web` build currently fails (another package is in progress), so both APKs ship the placeholder page. Re-run the build script once `apps/web` builds.
- The Omnilingual model has no language switch. `lang` is recorded only. Output has no punctuation, English is lowercase, and Hindi can come out in Urdu script (`script: 'arabic'` in the result tells the UI to run a transliteration pass).
- Memory: the recognizer takes ~400–500 MB native. Phones with 3 GB RAM or less may get killed; call `unloadModel()` after ASR.
- A `transcribe()` started while a model download/import is running is rejected with `BUSY`; a model job started during ASR waits until the running ASR job finishes (both use the same ASR thread to release the recognizer).
- The media route serves only the first range of a multi-range request (single-part 206), which is what `<video>` and fetch slicing use.
- Long media: PCM goes to a cache file (16 kHz s16 = 1.9 MB/min), so a 1 h file needs ~115 MB of cache, not RAM.

## Manual device checklist

Use an Android 10+ arm64 phone with USB debugging (`adb`).

1. **Install:** `adb install -r release/Studio47-1.0.0-debug.apk` (for release, uninstall the debug build first because the signatures differ). The launcher shows a violet→pink icon with a play triangle and "47", and the splash is dark.
2. **WebView gate:** tap *WebView check*. `webViewVersion` major should be ≥ 94, and `VideoEncoder` should be present. On a WebView below 94 (disable the WebView updates on an old test phone), Capacitor's "update WebView" error page should appear instead of the app.
3. **Pick a 500 MB video:** *Video/audio chuno* → pick a large file from Gallery or Files. The preview `<video>` plays and can seek (Range requests through `/_s47_media_/`). Check `adb logcat | grep -i OutOfMemory`: there should be no OOM. Kill and reopen the app; the same uri still opens (the persisted grant works).
4. **ASR download:** *Model status* shows `missing`. Tap *Model download* on Wi-Fi; the progress bar moves (`download` → `verify` → `extract`). Turn on airplane mode halfway, then retry: it resumes from the partial bytes instead of starting at 0. At the end, status is `ready` and `verified: true`, and about 370 MB is used in *App info → Storage*.
5. **Import instead:** *Model hatao*, then `adb push sherpa-onnx-omnilingual-...tar.bz2 /sdcard/Download/` and *Model import* → pick it. Status becomes `ready`. Also try picking `model.int8.onnx` + `tokens.txt` together.
6. **ASR on a 60 s clip** in airplane mode: pick a Hindi reel (mp4) and tap *ASR chalao*. You get `asrProgress` phases decode-audio → vad → asr (with partial words) → done, and Devanagari words with monotonic `t`/`e`. Note `elapsedMs` (expect RTF 0.2–0.6 on a recent phone). Test *Cancel* mid-run: it rejects with `CANCELLED`. Also run it on an m4a, an mp3 and a wav.
7. **Export sink:** the test page writes a 50 MB file in 1 MB `appendChunk` calls and prints MB/s. Note the number.
8. **Save to gallery:** the file appears in Gallery under *Movies/Studio47* (on Android 8–9, allow the storage permission prompt).
9. **Share:** the share sheet opens and WhatsApp/Instagram receives the mp4.
10. **Secrets:** set a dummy key, kill the app, get it back (same value), delete it, get it again (`null`).
11. **Rotation/background:** start ASR, press Home, come back after 30 s: the job finishes or is still progressing, and the app has not crashed.
