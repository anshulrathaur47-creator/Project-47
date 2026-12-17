#!/usr/bin/env bash
# Downloads the offline AI models Studio47 bundles into models/ (git-ignored) and records
# bytes + sha256 in models/manifest.json. Also refreshes packages/assets/models.catalog.json
# (committed, small), which lists every model incl. the omnilingual ASR tarball that the app
# downloads on first use (bundled: false).
#
#   bash tools/fetch-models.sh            # core set (BRIEF 3.4)
#   bash tools/fetch-models.sh --all      # + selfie_multiclass, efficientdet_lite0, magic_touch
#   bash tools/fetch-models.sh --verify   # re-check files in models/ against models/manifest.json
#
# Env: MODELS_DIR (default <repo>/models), OMNI_LOCAL (local copy of the ASR tarball used only
# to compute its sha256; default /home/user/s47-cache/dl/dl/omni.tar.bz2).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODELS_DIR="${MODELS_DIR:-$ROOT/models}"
CATALOG="$ROOT/packages/assets/models.catalog.json"
OMNI_LOCAL="${OMNI_LOCAL:-/home/user/s47-cache/dl/dl/omni.tar.bz2}"
MP="https://storage.googleapis.com/mediapipe-models"
SO="https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models"

# id|file|url|bundled|set|purpose
MODELS=(
  "blaze_face_short_range|blaze_face_short_range.tflite|$MP/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite|true|core|Face detection for auto-reframe and face-aware caption placement"
  "selfie_segmenter|selfie_segmenter.tflite|$MP/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite|true|core|Person matte (portrait) for behind-the-person text, glow cutout, background blur"
  "selfie_segmenter_landscape|selfie_segmenter_landscape.tflite|$MP/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite|true|core|Person matte for landscape sources"
  "pose_landmarker_lite|pose_landmarker_lite.task|$MP/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task|true|core|Body pose for reframing and motion-aware effects"
  "face_landmarker|face_landmarker.task|$MP/face_landmarker/face_landmarker/float16/latest/face_landmarker.task|true|core|Face mesh + blendshapes (expressions, eye/mouth anchors)"
  "silero_vad|silero_vad.onnx|$SO/silero_vad.onnx|true|core|Voice activity detection: silence cuts and sentence breaks for ASR"
  "selfie_multiclass_256x256|selfie_multiclass_256x256.tflite|$MP/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite|false|all|Multi-class matte (hair, skin, clothes) for desktop"
  "efficientdet_lite0|efficientdet_lite0.tflite|$MP/object_detector/efficientdet_lite0/float16/latest/efficientdet_lite0.tflite|false|all|Object detection for smart reframe of non-person subjects"
  "magic_touch|magic_touch.tflite|$MP/interactive_segmenter/magic_touch/float32/latest/magic_touch.tflite|false|all|Tap-to-select interactive segmentation"
)
OMNI_ID="omnilingual_asr_300m_int8"
OMNI_FILE="sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12.tar.bz2"
OMNI_URL="$SO/$OMNI_FILE"
OMNI_BYTES=292571207

MODE="core"
for a in "$@"; do
  case "$a" in
    --all) MODE="all" ;;
    --verify) MODE="verify" ;;
    -h|--help) sed -n '2,14p' "$0"; exit 0 ;;
    *) echo "unknown option: $a" >&2; exit 2 ;;
  esac
done

mkdir -p "$MODELS_DIR"

if [[ "$MODE" == "verify" ]]; then
  [[ -f "$MODELS_DIR/manifest.json" ]] || { echo "no $MODELS_DIR/manifest.json; run without --verify first" >&2; exit 1; }
  node -e '
    const fs = require("fs"), path = require("path"), crypto = require("crypto");
    const dir = process.argv[1];
    const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    let bad = 0;
    for (const e of m.models) {
      const f = path.join(dir, e.file);
      if (!fs.existsSync(f)) { console.log(`MISSING ${e.file}`); bad++; continue; }
      const buf = fs.readFileSync(f);
      const sha = crypto.createHash("sha256").update(buf).digest("hex");
      const ok = buf.length === e.bytes && sha === e.sha256;
      console.log(`${ok ? "OK     " : "BAD    "} ${e.file} ${buf.length} ${sha}`);
      if (!ok) bad++;
    }
    if (bad) { console.error(`${bad} model(s) failed verification`); process.exit(1); }
    console.log(`all ${m.models.length} models verified`);
  ' "$MODELS_DIR"
  exit 0
fi

ROWS=()
for row in "${MODELS[@]}"; do
  IFS='|' read -r id file url bundled set purpose <<<"$row"
  if [[ "$set" == "all" && "$MODE" != "all" ]]; then continue; fi
  dst="$MODELS_DIR/$file"
  if [[ ! -s "$dst" ]]; then
    echo "download $file"
    curl -fL --retry 3 --retry-delay 2 -sS -o "$dst.part" "$url"
    mv "$dst.part" "$dst"
  else
    echo "have     $file"
  fi
  bytes=$(stat -c %s "$dst")
  sha=$(sha256sum "$dst" | cut -d' ' -f1)
  ROWS+=("$id|$file|$url|$bundled|$set|$purpose|$bytes|$sha")
done

# sha256 of the ASR tarball: from a local copy of exactly that file, else keep the catalog value.
OMNI_SHA=""
if [[ -f "$OMNI_LOCAL" && "$(stat -c %s "$OMNI_LOCAL")" == "$OMNI_BYTES" ]]; then
  echo "hash     $OMNI_FILE (local copy)"
  OMNI_SHA=$(sha256sum "$OMNI_LOCAL" | cut -d' ' -f1)
fi

printf '%s\n' "${ROWS[@]}" | node -e '
  const fs = require("fs");
  const [modelsDir, catalogPath, omniId, omniFile, omniUrl, omniBytes, omniShaIn] = process.argv.slice(1);
  const rows = fs.readFileSync(0, "utf8").trim().split("\n").filter(Boolean).map((l) => {
    const [id, file, url, bundled, set, purpose, bytes, sha256] = l.split("|");
    return { id, file, url, bytes: Number(bytes), sha256, bundled: bundled === "true", set, purpose };
  });
  // models/manifest.json: keep entries from an earlier --all run whose files are still present,
  // so a later core-only run does not drop them from --verify.
  let prevManifest = [];
  try { prevManifest = JSON.parse(fs.readFileSync(`${modelsDir}/manifest.json`, "utf8")).models || []; } catch {}
  const man = new Map(prevManifest.filter((e) => fs.existsSync(`${modelsDir}/${e.file}`)).map((e) => [e.id, e]));
  for (const { id, file, url, bytes, sha256 } of rows) man.set(id, { id, file, url, bytes, sha256 });
  const manOut = [...man.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  fs.writeFileSync(`${modelsDir}/manifest.json`, JSON.stringify({ models: manOut }, null, 2) + "\n");
  // Catalog: merge with the existing one so models not fetched this run (e.g. --all set) keep their entry.
  let prev = [];
  try { prev = JSON.parse(fs.readFileSync(catalogPath, "utf8")); } catch {}
  const byId = new Map(prev.map((e) => [e.id, e]));
  for (const r of rows) byId.set(r.id, r);
  const omniPrev = byId.get(omniId);
  const omniSha = omniShaIn || (omniPrev && omniPrev.sha256) || null;
  byId.set(omniId, { id: omniId, file: omniFile, url: omniUrl, bytes: Number(omniBytes), sha256: omniSha, bundled: false, set: "asr",
    purpose: "Offline speech recognition (1600 languages incl. Hindi) for captions and lyric timing; downloaded on first use, extracted into app storage" });
  const order = ["core", "all", "asr"];
  const out = [...byId.values()].sort((a, b) => order.indexOf(a.set) - order.indexOf(b.set) || (a.id < b.id ? -1 : 1));
  fs.writeFileSync(catalogPath, JSON.stringify(out, null, 2) + "\n");
  console.log(`models/manifest.json: ${manOut.length} models (${rows.length} this run); catalog: ${out.length} entries`);
' "$MODELS_DIR" "$CATALOG" "$OMNI_ID" "$OMNI_FILE" "$OMNI_URL" "$OMNI_BYTES" "$OMNI_SHA"
