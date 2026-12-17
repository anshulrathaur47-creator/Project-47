# Studio47: rules for everyone building it

Studio47 is a personal, offline-first AI video editor. The full spec is `BRIEF.md`. The research behind it is in `docs/research/`:
- `catalog.json`: 150 skills mapped to app features
- `engines.md`: the user's own engines and kits
- `research.json`: verified versions and build recipes

## Hard rules
1. **The contract is frozen.**
   - `packages/core/src/model.ts` and `packages/core/src/registry.ts` define the shared types.
   - You may add *optional* fields. Never rename or remove fields.
   - If you need a change, write it in `REQUESTS.md` inside your own folder.
2. **Folder ownership.**
   - Only edit files inside the folders your work package owns.
   - Import other packages only via `@s47/<pkg>` (its `src/index.ts`).
   - UI-free packages never import React.
3. **Dependencies.**
   - The root workspace is already installed. Do not run a bare `npm install`.
   - If you truly need a new package, run `flock /tmp/s47-npm.lock npm i -w @s47/<pkg> <name>@<exact version>`.
   - Never use a CDN at runtime or build time: `cdn.jsdelivr`, `unpkg` and `huggingface` are blocked anyway.
   - Everything must work offline.
4. **Plugin style.** Each package's `src/index.ts` exports `registerAll(reg: Registries)` plus its public API. No side effects on import.
5. **Determinism.** Render and evaluation code never uses `Math.random()` or `Date.now()`; use the seeded hash from `@s47/core`.
6. **Tests.**
   - Each package must pass `npm run test -w @s47/<pkg>` (Vitest) and `npm run typecheck -w @s47/<pkg>` (tsc).
   - Browser tests (WebGL, WebCodecs, fonts) use Playwright with the preinstalled Chromium: `require('playwright')`, `chromium.launch()`. Do not run `playwright install`.
   - Put browser tests under `<pkg>/test/browser/*.spec.ts` with a small Vite or esbuild harness, or a `vitest` browser-free design where possible.
   - Pass `--trace off`.
7. **Real implementations, not stubs.**
   - No `TODO: implement`, no fake return values, no `throw new Error('not implemented')` in v1 features.
   - If something truly cannot be done here, explain it in your package `README.md` under "Known limits".
8. **No secrets.** Never write or commit an API key. The Claude key comes from `SecretStore` at runtime.
9. **Big files.**
   - Never commit model files, APKs, exe files or anything over 20 MB.
   - `models/`, `release/` and `node_modules/` are git-ignored.
   - The ASR model is downloaded on first use inside the app; it is not bundled. Local copies for testing live in `/home/user/s47-cache/`:
     - `omnilingual/`: sherpa-onnx omnilingual 300M int8 ctc, plus whisper-tiny
     - `dl/omni.tar.bz2`
     - `dl/aar/a.aar`: sherpa-onnx-2.0.4.aar
     - `dl/ffmpeg-win-shared.zip`
10. **Do not git commit or push.** The lead integrates and commits.
11. **House style:**
    - 9:16, 1080x1920, 30 fps.
    - Handle `@anshul_rathaur47` on every export.
    - Song reels show lyrics only, in Devanagari, word by word, in the lower third.
    - Transitions are varied, each with motion blur and an SFX.
    - UI language is simple Hinglish.

## Layout
```
packages/core  platform  media  render  text  transitions  effects  audio  ai  presets  assistant  assets
apps/web (Vite React UI)   apps/desktop (Electron, own npm project)   apps/android (Capacitor, own npm project)
fixtures/ (test media)     tools/ (build scripts)     models/ (git-ignored)
```
Node 22 is on PATH. Capacitor's CLI needs Node 24: `npm i --prefix .tools/node24 node@24` (registry.npmjs.org works).
