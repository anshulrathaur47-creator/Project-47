# @s47/assets

Bundled, offline assets for Studio47 and typed helpers to use them.

| Folder | What | Built by |
|---|---|---|
| `fonts/` | 33 OFL families, 52 woff2 files (latin + devanagari subsets, variable where available), `fonts.json`, `OFL-LICENSES.md` | `node tools/fetch-fonts.mjs` (npm pack of pinned @fontsource packages) |
| `sfx/` | 250 CC0 SFX as Ogg Opus mono 48 kHz 28 kbps, `manifest.json` | `node tools/build-audio.mjs` |
| `music/` | 3 CC0 beds (sad-piano 70, lofi-chill 82, masti-upbeat 120 bpm), Opus 64 kbps stereo, `manifest.json` | `node tools/build-audio.mjs` |
| `brand/` | `brand.json` (handle, colours, fonts, watermark, news-only Media Times kit) + news logo | hand-written |
| `skills/` | `skills-index.json`, `skill-index.txt` (frozen Claude system block), `docs/*.md`, `LICENSES.md` | `node tools/build-skill-index.mjs` |
| `models.catalog.json` | every model the app knows (url, bytes, sha256, bundled, purpose) | `bash tools/fetch-models.sh [--all]` |
| `manifest.json` | totals per folder | `node tools/build-assets-manifest.mjs` |

Rebuild all: `npm run build:assets -w @s47/assets` (needs ffmpeg with libopus, network to registry.npmjs.org, and `~/.claude/workspace`).

## API (`src/index.ts`)
- Data: `fonts`, `sfx`, `music`, `brand`, `modelsCatalog`, `TRANSITION_SFX_IDS`, `BUDGETS`, `SFX_SYNONYMS`.
- URLs: `setAssetBase(url|null)`, `assetUrl(relPath)`, `sfxUrl(id)`, `skillDocUrl(entry)`. Without a base, URLs resolve via `new URL(..., import.meta.url)`, which Vite turns into emitted files.
- Fonts: `fontFaces(families?)`, `fontFaceCss(families?)`, `fontFamilies()`, `hasFont(family, weight, style)`, `createFontLoader(target?)` (a core `FontLoader` on the FontFace API, works in workers).
- SFX: `sfxById(id)`, `searchSfx(query, {limit, category})`, `searchSfxScored(...)` (tokenised, Hinglish + Devanagari synonyms, deterministic).
- Music: `musicBeds({mood, minBpm, maxBpm})`, `musicById(id)`.
- Models: `modelRef(id)`, `bundledModels()`.
- Skills (lazy): `skillsIndex()`, `skillIndexText()`.
- `registerAll(reg)`: no-op, assets add no registry plugins.

## Known limits
- The build scripts read the user's local workspace (`~/.claude/workspace`, `~/.claude/skills`); the outputs are committed so the app and tests do not need it. The "byte-identical skill index" test is skipped when those folders are absent.
- Skills whose repo has no licence file and no `license:` frontmatter (Remotion / HyperFrames / Figma copies, ffmpeg-* skills, lemo-opuscar, remotion-motion-designer, session-start-hook, slideshow, style-sampling, reverse-any-video, media-use) are indexed by description only. The user's own skills are marked `own` and their docs are bundled.
- `models.catalog.json` marks the `--all` models (selfie_multiclass, efficientdet_lite0, magic_touch) `bundled: false`; platform builds decide per target (BRIEF 3.4: Windows bundles selfie_multiclass).
- Very short Kenney UI clicks are about 20 ms after silence trimming, close to Opus' 20 ms frame; they still play correctly.
- `face_landmarker` is marked `bundled: true`, but BRIEF 3.4 leaves it out of the Android lite APK; the Android build must skip it there.
- Most MediaPipe URLs end in `/latest/`. The catalog pins the sha256 of the file fetched at build time, so if Google republishes a model, `fetch-models.sh --verify` (and any in-app hash check) will flag the new file until the catalog is regenerated.
- Skill-index test: it compares a fresh build with the committed `skill-index.txt`, so it fails (by design) when the user adds or edits a skill in `~/.claude/workspace` or `~/.claude/skills` until `node tools/build-skill-index.mjs` is re-run.
