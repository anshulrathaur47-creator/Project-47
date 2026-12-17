#!/usr/bin/env bash
# Build the Studio47 Android APK.
#   bash scripts/build-apk.sh [debug|release]      (an extra "lite"/"full" arg is accepted and ignored:
#                                                   the ASR model is never bundled, it is downloaded in-app)
# Env:
#   S47_ABIS=arm64-v8a            comma list; add x86_64 for emulator testing (+~33 MB)
#   S47_SKIP_WEB=1                do not build ../web even if it exists
#   S47_WEB_DIR=<dir>             force a webDir (relative to apps/android), e.g. test-web
#   S47_KEY_DIR=~/.s47            where the release keystore + keystore.properties live (never in the repo)
#   S47_VERSION_CODE=<int>        default derived from package.json version (MMmmpp)
set -euo pipefail

TYPE="${1:-debug}"
case "$TYPE" in debug|release) ;; *) echo "usage: $0 [debug|release]" >&2; exit 2;; esac

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"          # apps/android
STUDIO="$(cd "$HERE/../.." && pwd)"                              # apps/studio47
WEB="$STUDIO/apps/web"
NODE24_DIR="$STUDIO/.tools/node24"
NODE24_BIN="$NODE24_DIR/node_modules/node/bin"
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* 2>/dev/null | sort -V | tail -1)"
ABIS="${S47_ABIS:-arm64-v8a}"
KEY_DIR="${S47_KEY_DIR:-$HOME/.s47}"
AAR_NAME="sherpa-onnx-2.0.4.aar"
AAR_SHA256="1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc"
AAR_URL="https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/$AAR_NAME"
AAR_CACHE="${S47_AAR_CACHE:-/home/user/s47-cache/dl/aar/a.aar}"

VER="$(node -p "require('$HERE/package.json').version")"
IFS=. read -r V1 V2 V3 <<<"$VER"
VCODE="${S47_VERSION_CODE:-$((V1 * 10000 + V2 * 100 + V3))}"
step() { printf '\n== %s\n' "$*"; }

[ -d "$ANDROID_HOME/platforms/android-37.0" ] || { echo "Android SDK platform android-37.0 missing in $ANDROID_HOME (see BRIEF 3.2)"; exit 1; }
[ -n "$BT" ] || { echo "no build-tools in $ANDROID_HOME"; exit 1; }

step "Node 24 for the Capacitor CLI"
if [ ! -x "$NODE24_BIN/node" ]; then npm i --prefix "$NODE24_DIR" node@24 --no-audit --no-fund; fi
"$NODE24_BIN/node" -v

step "npm deps (apps/android is its own npm project)"
if [ ! -d "$HERE/node_modules/@capacitor/android" ]; then
  (cd "$HERE" && PATH="$NODE24_BIN:$PATH" npm install --no-workspaces --no-audit --no-fund)
fi

step "web assets"
if [ -n "${S47_WEB_DIR:-}" ]; then
  WEB_DIR="$S47_WEB_DIR"
elif [ -f "$WEB/package.json" ] && [ "${S47_SKIP_WEB:-0}" != "1" ] && (cd "$STUDIO" && npm run build -w apps/web); then
  WEB_DIR="../web/dist"
elif [ -f "$WEB/dist/index.html" ]; then
  echo "WARN: web build skipped or failed; packaging the existing $WEB/dist"
  WEB_DIR="../web/dist"
else
  echo "WARN: no web build available; packaging the placeholder page (test-web)"
  WEB_DIR="test-web"
fi
if [ ! -f "$HERE/$WEB_DIR/index.html" ]; then
  echo "WARN: $WEB_DIR/index.html missing, falling back to the placeholder page (test-web)"; WEB_DIR="test-web"
fi
echo "webDir = $WEB_DIR"

step "sherpa-onnx AAR"
AAR="$HERE/android/app/libs/$AAR_NAME"
mkdir -p "$(dirname "$AAR")"
if [ ! -f "$AAR" ] || [ "$(sha256sum "$AAR" | cut -d' ' -f1)" != "$AAR_SHA256" ]; then
  if [ -f "$AAR_CACHE" ]; then cp "$AAR_CACHE" "$AAR"; else curl -fL --retry 3 -o "$AAR" "$AAR_URL"; fi
fi
echo "$AAR_SHA256  $AAR" | sha256sum -c -

step "cap sync android"
(cd "$HERE" && PATH="$NODE24_BIN:$PATH" S47_WEB_DIR="$WEB_DIR" npx cap sync android)
echo "sdk.dir=$ANDROID_HOME" > "$HERE/android/local.properties"

step "gradle assemble $TYPE ($ABIS)"
GTASK="assembleDebug"; [ "$TYPE" = release ] && GTASK="assembleRelease"
# release: always produce the unsigned APK here and sign it below with apksigner
(cd "$HERE/android" && ./gradlew "$GTASK" --no-daemon -q \
  -Ps47.abis="$ABIS" -Ps47.versionName="$VER" -Ps47.versionCode="$VCODE" \
  -Ps47.keystoreProperties=/nonexistent)

OUT_DIR="$HERE/release"; mkdir -p "$OUT_DIR"
OUT="$OUT_DIR/Studio47-$VER-$TYPE.apk"
if [ "$TYPE" = debug ]; then
  cp "$HERE/android/app/build/outputs/apk/debug/app-debug.apk" "$OUT"
else
  step "release keystore ($KEY_DIR, outside git)"
  mkdir -p "$KEY_DIR"; chmod 700 "$KEY_DIR"
  KS="$KEY_DIR/studio47-release.jks"; PROPS="$KEY_DIR/keystore.properties"
  case "$(cd "$(dirname "$KS")" && pwd -P)/" in "$(cd "$STUDIO/../.." && pwd -P)/"*)
    echo "refusing: keystore $KS is inside the git repo" >&2; exit 1;; esac
  if [ ! -f "$KS" ]; then
    OLD_UMASK="$(umask)"; umask 077
    PASS="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
    # passwords go through the environment, never argv (visible in ps)
    S47_KS_PASS="$PASS" keytool -genkeypair -keystore "$KS" -alias studio47 -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass:env S47_KS_PASS -keypass:env S47_KS_PASS -dname "CN=Studio47, O=anshul_rathaur47, C=IN" >/dev/null 2>&1
    printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=studio47\nkeyPassword=%s\n' "$KS" "$PASS" "$PASS" > "$PROPS"
    chmod 600 "$KS" "$PROPS"; umask "$OLD_UMASK"
    echo "NEW keystore created: $KS  (BACK IT UP with $PROPS: without it you cannot update the app)"
  fi
  [ -f "$PROPS" ] || { echo "keystore exists but $PROPS is missing: restore it from your backup" >&2; exit 1; }
  STOREPASS="$(grep '^storePassword=' "$PROPS" | cut -d= -f2-)"
  KEYPASS="$(grep '^keyPassword=' "$PROPS" | cut -d= -f2-)"
  ALIAS="$(grep '^keyAlias=' "$PROPS" | cut -d= -f2-)"
  UNSIGNED="$HERE/android/app/build/outputs/apk/release/app-release-unsigned.apk"
  ALIGNED="$HERE/android/app/build/outputs/apk/release/app-release-aligned.apk"
  "$BT/zipalign" -f -P 16 4 "$UNSIGNED" "$ALIGNED"
  S47_KS_PASS="$STOREPASS" S47_KEY_PASS="$KEYPASS" "$BT/apksigner" sign --ks "$KS" --ks-key-alias "$ALIAS" \
    --ks-pass env:S47_KS_PASS --key-pass env:S47_KEY_PASS --out "$OUT" "$ALIGNED"
  rm -f "$OUT.idsig"
fi

step "verify"
"$BT/zipalign" -c -P 16 4 "$OUT" && echo "zipalign: OK (16 KB page aligned .so)"
"$BT/apksigner" verify --print-certs "$OUT" | grep -E "Signer #1 certificate DN|SHA-256 digest" || true
"$BT/apksigner" verify "$OUT" && echo "apksigner verify: OK"
unzip -l "$OUT" | grep -E "lib/.*\.so$|assets/public/index.html$" || true
SIZE=$(stat -c %s "$OUT")
echo "APK: $OUT"
echo "size: $SIZE bytes ($(awk "BEGIN{printf \"%.1f\", $SIZE/1048576}") MB)"
