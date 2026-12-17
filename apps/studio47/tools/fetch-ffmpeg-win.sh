#!/usr/bin/env bash
# Optional helper for the Windows build: puts ffmpeg.exe + ffprobe.exe (BtbN win64 GPL build)
# into apps/desktop/vendor/ffmpeg-win/ (git-ignored), for electron-builder extraResources.
#
#   bash tools/fetch-ffmpeg-win.sh [--zip <path>] [--out <dir>] [--force]
#
# Uses the cached zip /home/user/s47-cache/dl/ffmpeg-win-shared.zip when present, otherwise
# downloads BtbN "latest" ffmpeg-master-latest-win64-gpl.zip from GitHub into the cache.
# The two exe files are about 170 MB each; never commit them.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ZIP="/home/user/s47-cache/dl/ffmpeg-win-shared.zip"
OUT="$ROOT/apps/desktop/vendor/ffmpeg-win"
URL="https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip"
FORCE=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --zip) ZIP="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --force) FORCE=1; shift ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

if [[ $FORCE -eq 0 && -s "$OUT/ffmpeg.exe" && -s "$OUT/ffprobe.exe" ]]; then
  echo "already present: $OUT"; exit 0
fi

if [[ ! -s "$ZIP" ]]; then
  ZIP="${XDG_CACHE_HOME:-$HOME/.cache}/studio47/ffmpeg-master-latest-win64-gpl.zip"
  mkdir -p "$(dirname "$ZIP")"
  echo "downloading $URL"
  curl -fL --retry 3 -sS -o "$ZIP.part" "$URL"
  mv "$ZIP.part" "$ZIP"
fi

mkdir -p "$OUT"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Only the two executables (plus the licence) are extracted, wherever the zip nests them.
unzip -q -o "$ZIP" '*/bin/ffmpeg.exe' '*/bin/ffprobe.exe' '*/LICENSE.txt' -d "$TMP" 2>/dev/null || unzip -q -o "$ZIP" '*/bin/ffmpeg.exe' '*/bin/ffprobe.exe' -d "$TMP"
for f in ffmpeg.exe ffprobe.exe; do
  src="$(find "$TMP" -type f -name "$f" | head -1)"
  [[ -n "$src" ]] || { echo "$f not found in $ZIP" >&2; exit 1; }
  cp "$src" "$OUT/$f"
done
lic="$(find "$TMP" -type f -name LICENSE.txt | head -1)"
[[ -n "$lic" ]] && cp "$lic" "$OUT/LICENSE.txt"

# Sanity check: both must be PE executables.
for f in ffmpeg.exe ffprobe.exe; do
  [[ "$(head -c 2 "$OUT/$f")" == "MZ" ]] || { echo "$OUT/$f is not a Windows executable" >&2; exit 1; }
done
( cd "$OUT" && sha256sum ffmpeg.exe ffprobe.exe > SHA256SUMS )
ls -la "$OUT"
