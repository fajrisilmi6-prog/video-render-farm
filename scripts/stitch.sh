#!/usr/bin/env bash
# Gabungkan segmen MP4 jadi satu video vertikal. Opsional campur voiceover.
# Usage: bash scripts/stitch.sh JOB_DIR SEGMENTS_DIR OUTPUT.mp4
set -euo pipefail

JOB_DIR="${1:?usage: stitch.sh JOB_DIR SEGMENTS_DIR OUTPUT.mp4}"
SEG_DIR="${2:?usage: stitch.sh JOB_DIR SEGMENTS_DIR OUTPUT.mp4}"
OUT="${3:?usage: stitch.sh JOB_DIR SEGMENTS_DIR OUTPUT.mp4}"

WIDTH="${RENDER_WIDTH:-1080}"
HEIGHT="${RENDER_HEIGHT:-1920}"
FPS="${RENDER_FPS:-30}"
VF="scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS},format=yuv420p"

command -v ffmpeg >/dev/null || { echo "ERROR: ffmpeg tidak ditemukan" >&2; exit 1; }
command -v ffprobe >/dev/null || { echo "ERROR: ffprobe tidak ditemukan" >&2; exit 1; }
mkdir -p "$(dirname "$OUT")"

mapfile -t SEGS < <(find "$SEG_DIR" -maxdepth 1 -type f -iname '*.mp4' | sort)
if [ "${#SEGS[@]}" -eq 0 ]; then
  echo "ERROR: tidak ada segmen .mp4 di $SEG_DIR" >&2
  exit 1
fi
echo "== stitch: ${#SEGS[@]} segmen -> ${WIDTH}x${HEIGHT}@${FPS} =="

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

for i in "${!SEGS[@]}"; do
  seg="${SEGS[$i]}"
  name="$(printf '%03d' "$i").mp4"
  echo "  normalize: $(basename "$seg")"
  has_audio="$(ffprobe -v error -select_streams a:0 -show_entries stream=index -of csv=p=0 "$seg" | head -n 1 || true)"
  if [ -n "$has_audio" ]; then
    ffmpeg -y -hide_banner -loglevel error -i "$seg" \
      -filter_complex "[0:v]${VF}[v];[0:a]aresample=48000,aformat=channel_layouts=stereo[a]" \
      -map '[v]' -map '[a]' -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
      -c:a aac -b:a 192k -movflags +faststart "$TMP/$name"
  else
    ffmpeg -y -hide_banner -loglevel error -i "$seg" \
      -f lavfi -i 'anullsrc=channel_layout=stereo:sample_rate=48000' \
      -filter_complex "[0:v]${VF}[v];[1:a]aformat=channel_layouts=stereo[a]" \
      -map '[v]' -map '[a]' -shortest -c:v libx264 -preset medium -crf 20 \
      -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$TMP/$name"
  fi
done

CONCAT="$TMP/concat.txt"
: > "$CONCAT"
for f in "$TMP"/*.mp4; do
  printf "file '%s'\n" "$(realpath "$f")" >> "$CONCAT"
done

STITCHED="$TMP/stitched.mp4"
ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$CONCAT" -c copy "$STITCHED"

VO_TRACK="${4:-}"
if [ -n "$VO_TRACK" ] && [ ! -f "$VO_TRACK" ]; then VO_TRACK=""; fi
if [ -z "$VO_TRACK" ]; then
  for f in "$(dirname "$SEG_DIR")/vo/vo_track.wav" "$(dirname "$SEG_DIR")/vo/vo_track.mp3"; do
    if [ -f "$f" ]; then VO_TRACK="$f"; break; fi
  done
fi

VOICE=""
for f in "$JOB_DIR"/voice.mp3 "$JOB_DIR"/voice.wav "$JOB_DIR"/audio.mp3 "$JOB_DIR"/audio.wav; do
  if [ -f "$f" ]; then VOICE="$f"; break; fi
done

if [ -z "$VO_TRACK" ] && [ -z "$VOICE" ]; then
  echo "ERROR: stitch.sh wajib menerima VO (argumen ke-4 atau <job>/voice.mp3|wav)." >&2
  echo "Setiap video video-render-farm harus punya voiceover bahasa Indonesia." >&2
  exit 1
fi

if [ -n "$VO_TRACK" ] || [ -n "$VOICE" ]; then
  if [ -n "$VO_TRACK" ]; then
    SRC="$VO_TRACK"
    echo "== mix VO sinkron: $(basename "$SRC") =="
  else
    SRC="$VOICE"
    echo "== mix voiceover: $(basename "$SRC") =="
  fi
  # Input opsional ke-5: bed.wav / sfx_mix.wav dari scripts/gen_bgm_sfx.py
  # (jalur explainer). 6=bed, 7=sfx -> kalau tidak ada, fallback ke perilaku lama.
  BED_TRACK="${5:-}"
  SFX_TRACK="${6:-}"
  if [ -z "$BED_TRACK" ] || [ ! -f "$BED_TRACK" ]; then BED_TRACK=""; fi
  if [ -z "$SFX_TRACK" ] || [ ! -f "$SFX_TRACK" ]; then SFX_TRACK=""; fi
  echo "BGM/SFX: bed=${BED_TRACK:-<tidak ada>} sfx=${SFX_TRACK:-<tidak ada>}"
  BGM_LEVEL="${BGM_VOLUME:-0.12}"
  VO_LEVEL="${VO_VOLUME:-1.35}"

  # Fade-out BGM 1 detik di akhir (agar VO tetap dominan)
  DUR="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$STITCHED" || echo 0)"
  FADE_ST="$(python3 - <<'PY'
import os
try:
  d=float(os.environ.get('DUR','0'))
except Exception:
  d=0
print(max(0.0, d-1.0))
PY
  )"

  if [ -n "$BED_TRACK" ] && [ -n "$SFX_TRACK" ]; then
    # Jalur baru (explainer 2026-12-09): bed+sfx sudah di-dB-kan LALU di-mix.
    ffmpeg -y -hide_banner -loglevel error -i "$STITCHED" -i "$SRC" -i "$BED_TRACK" -i "$SFX_TRACK" \
      -filter_complex "[1:a]volume=${VO_LEVEL}[vo];[2:a]volume=1.0,afade=t=out:st=${FADE_ST}:d=1[bed];[3:a]volume=1.0[sfx];[vo][bed][sfx]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95[a]" \
      -map 0:v -map '[a]' -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 \
      -movflags +faststart "$OUT"
  else
    ffmpeg -y -hide_banner -loglevel error -i "$STITCHED" -i "$SRC" \
      -filter_complex "[0:a]volume=${BGM_LEVEL},afade=t=out:st=${FADE_ST}:d=1[bgm];[1:a]volume=${VO_LEVEL}[vo];[bgm][vo]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]" \
      -map 0:v -map '[a]' -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 \
      -movflags +faststart "$OUT"
  fi
else
  cp "$STITCHED" "$OUT"
fi

echo "== selesai: $OUT =="
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate \
  -of default=noprint_wrappers=1 "$OUT"

echo "== cek level audio final =="
ffmpeg -hide_banner -nostats -i "$OUT" -af volumedetect -f null - 2>&1 \
  | grep -E 'mean_volume|max_volume' || true
