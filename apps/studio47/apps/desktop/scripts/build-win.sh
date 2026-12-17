#!/usr/bin/env bash
# Build the Windows installers from Linux (no Wine): NSIS setup (with uninstaller) + portable exe.
#
#   bash scripts/build-win.sh            # build web (if possible) + desktop + package
#   S47_WEB_DIST=/path/to/dist bash scripts/build-win.sh   # ship a specific web build
#   S47_SKIP_WEB=1 bash scripts/build-win.sh                # do not rebuild ../web
#   S47_ALLOW_PLACEHOLDER=1 ...                             # allow shipping test-web/ if the web build fails
#
# Output: release/Studio47 Setup <ver>.exe, release/Studio47 <ver>.exe, release/win-unpacked/
# The ASR model is NOT bundled (downloaded or imported in-app). silero_vad.onnx (644 KB) is.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$HERE"

# 1) Web UI (apps/web) -> ../web/dist, unless S47_WEB_DIST points elsewhere.
WEB="$HERE/../web"
if [[ -z "${S47_WEB_DIST:-}" && -z "${S47_SKIP_WEB:-}" && -f "$WEB/package.json" ]] \
   && node -e 'process.exit(require(process.argv[1]).scripts?.build ? 0 : 1)' "$WEB/package.json"; then
  echo "[build-win] building web UI (npm run build -w @s47/web)"
  if ! (cd "$HERE/../.." && npm run build -w @s47/web); then
    # Never ship a stale dist or the test placeholder by accident when the real UI exists.
    if [[ "${S47_ALLOW_PLACEHOLDER:-}" != "1" ]]; then
      echo "[build-win] ERROR: web build failed (set S47_ALLOW_PLACEHOLDER=1 to package anyway)" >&2
      exit 1
    fi
    echo "[build-win] WARNING: web build failed; packaging whatever ../web/dist has (or the placeholder)" >&2
  fi
fi
WEB_USED="$(node -e 'const c=require(process.argv[1]);const w=c.extraResources.find(e=>e.to==="web");console.log(w.from)' "$HERE/electron-builder.cjs" 2>/dev/null)"
echo "[build-win] web UI packaged from: $WEB_USED"
if [[ "$WEB_USED" == "$HERE/test-web" && -f "$WEB/package.json" && "${S47_ALLOW_PLACEHOLDER:-}" != "1" && -z "${S47_SKIP_WEB:-}" ]]; then
  echo "[build-win] ERROR: apps/web exists but has no dist/index.html; refusing to ship the placeholder (S47_ALLOW_PLACEHOLDER=1 to override)" >&2
  exit 1
fi

# 2) Dependencies, NSIS patch, Windows native addon, VAD.
[[ -d node_modules/electron-builder ]] || npm install --no-fund --no-audit
node tools/patch-nsis.cjs
node tools/ensure-win-native.cjs --strict
node tools/fetch-vad.cjs
[[ -f build/icon.ico ]] || node scripts/make-icons.mjs

# 3) Main/preload/utility bundles.
npx tsc -p tsconfig.json
node scripts/build.mjs

# 4) Package.
export EB_NSIS_NO_WINE=1
npx electron-builder --config electron-builder.cjs --win nsis portable --x64 --publish never

# 5) Verify the Windows native addon made it into app.asar.unpacked.
U="release/win-unpacked/resources/app.asar.unpacked/node_modules"
[[ -f release/win-unpacked/resources/web/index.html ]] || { echo "[build-win] MISSING resources/web/index.html" >&2; exit 1; }
[[ -f release/win-unpacked/resources/models/silero_vad.onnx ]] || { echo "[build-win] MISSING resources/models/silero_vad.onnx" >&2; exit 1; }
if find release/win-unpacked -name 'model.int8.onnx' | grep -q .; then echo "[build-win] ASR model must NOT be bundled" >&2; exit 1; fi
if find release/win-unpacked -path '*sherpa-onnx-linux-*' | grep -q .; then echo "[build-win] linux addon leaked into the Windows build" >&2; exit 1; fi
for f in sherpa-onnx-win-x64/sherpa-onnx.node sherpa-onnx-win-x64/onnxruntime.dll sherpa-onnx-win-x64/sherpa-onnx-c-api.dll sherpa-onnx-node/addon.js; do
  [[ -f "$U/$f" ]] || { echo "[build-win] MISSING $U/$f" >&2; exit 1; }
done
ls -la release/*.exe
echo "[build-win] OK"
