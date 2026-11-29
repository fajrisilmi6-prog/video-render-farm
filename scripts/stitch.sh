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

VOICE=""
for f in "$JOB_DIR"/voice.mp3 "$JOB_DIR"/voice.wav "$JOB_DIR"/audio.mp3 "$JOB_DIR"/audio.wav; do
  if [ -f "$f" ]; then VOICE="$f"; break; fi
done

if [ -n "$VOICE" ]; then
  echo "== mix voiceover: $(basename "$VOICE") =="
  ffmpeg -y -hide_banner -loglevel error -i "$STITCHED" -i "$VOICE" \
    -filter_complex "[0:a]volume=0.35[m];[1:a]volume=1.15[v];[m][v]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[a]" \
    -map 0:v -map '[a]' -c:v copy -c:a aac -b:a 192k -movflags +faststart "$OUT"
else
  cp "$STITCHED" "$OUT"
fi

echo "== selesai: $OUT =="
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,r_frame_rate \
  -of default=noprint_wrappers=1 "$OUT"
