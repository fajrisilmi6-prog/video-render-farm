#!/usr/bin/env bash
# Deteksi input di folder job dan render segmen yang sesuai ke SEGMENTS_DIR.
# Usage: bash scripts/render_segments.sh JOB_DIR SEGMENTS_DIR
set -euo pipefail

JOB_DIR="${1:?usage: render_segments.sh JOB_DIR SEGMENTS_DIR}"
SEG_DIR="${2:?usage: render_segments.sh JOB_DIR SEGMENTS_DIR}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$SEG_DIR"

idx=0
segment_name() {
  idx=$((idx + 1))
  printf '%02d-%s.mp4' "$idx" "$1"
}

# generate_vo.py menulis config turunan dengan dur = durasi VO + padding.
CARTOON_CONFIG="$JOB_DIR/scenes.json"
DERIVED_CONFIG="$(dirname "$SEG_DIR")/scenes.vo.json"
if [ -f "$DERIVED_CONFIG" ]; then CARTOON_CONFIG="$DERIVED_CONFIG"; fi

# Job boleh membawa job.sh sendiri. Kalau ada, script ini yang dipakai.
if [ -f "$JOB_DIR/job.sh" ]; then
  echo "== memakai renderer khusus: job.sh =="
  bash "$JOB_DIR/job.sh" "$SEG_DIR"
else

  # ---- 1. Cartoon: scenes.json -> make_video.py render ----
  if [ -f "$CARTOON_CONFIG" ]; then
    echo "== cartoon: $(basename "$CARTOON_CONFIG") =="
    VIDEO_FONT="${VIDEO_FONT:-$ROOT/skills/fonts/DejaVuSans-Bold.ttf}" \
      python3 "$ROOT/skills/cartoon-video-maker/scripts/make_video.py" render \
      --config "$CARTOON_CONFIG" --out "$SEG_DIR/$(segment_name cartoon)"
  fi

  # ---- 2. Kinetic lyric: *.lrc + audio -> render_lyric.py ----
  theme="whatsapp"
  [ -f "$JOB_DIR/theme.txt" ] && theme="$(tr -d '[:space:]' < "$JOB_DIR/theme.txt")"
  theme="${LYRIC_THEME:-$theme}"

  audio_generic=""
  for f in "$JOB_DIR"/*.mp3 "$JOB_DIR"/*.wav; do
    [ -f "$f" ] || continue
    case "$(basename "$f")" in voice.*|audio.*) continue ;; esac
    audio_generic="$f"
    break
  done

  for lrc in "$JOB_DIR"/*.lrc; do
    [ -f "$lrc" ] || continue
    audio=""
    for cand in "${lrc%.lrc}.mp3" "${lrc%.lrc}.wav" "$audio_generic"; do
      if [ -n "$cand" ] && [ -f "$cand" ]; then audio="$cand"; break; fi
    done
    if [ -z "$audio" ]; then
      echo "ERROR: $lrc tidak punya pasangan audio (.mp3/.wav, bukan voice/audio)" >&2
      exit 1
    fi
    echo "== kinetic-lyric: $(basename "$lrc") + $(basename "$audio") [$theme] =="
    python3 "$ROOT/skills/kinetic-lyric-video/scripts/render_lyric.py" \
      --lrc "$lrc" --audio "$audio" \
      --output "$SEG_DIR/$(segment_name lyric)" \
      --theme "$theme" --font-dir "$ROOT/skills/fonts"
  done

  # ---- 3. Manim: script.py (+ scenes.txt) -> manim -q<quality> ----
  if [ -f "$JOB_DIR/script.py" ]; then
    command -v manim >/dev/null || { echo "ERROR: manim belum terpasang" >&2; exit 1; }
    quality="$(tr -d '[:space:]' < "$JOB_DIR/quality.txt" 2>/dev/null || true)"
    quality="${quality:-l}"
    if [ -f "$JOB_DIR/scenes.txt" ]; then
      mapfile -t SCENES < <(grep -vE '^\s*(#|$)' "$JOB_DIR/scenes.txt" || true)
    else
      mapfile -t SCENES < <(grep -E '^class[[:space:]]+[A-Za-z_][A-Za-z0-9_]*\(.*Scene' \
        "$JOB_DIR/script.py" | sed -E 's/^class[[:space:]]+([A-Za-z_][A-Za-z0-9_]*).*/\1/' || true)
    fi
    [ "${#SCENES[@]}" -gt 0 ] || { echo "ERROR: tidak ada class Scene di script.py" >&2; exit 1; }
    echo "== manim: ${SCENES[*]} (q=$quality) =="
    (cd "$JOB_DIR" && manim -q"$quality" script.py "${SCENES[@]}")
    for scene in "${SCENES[@]}"; do
      found="$(find "$JOB_DIR/media" -type f -name "$scene.mp4" -print -quit 2>/dev/null || true)"
      [ -n "$found" ] || { echo "ERROR: output Manim tidak ditemukan untuk $scene" >&2; exit 1; }
      cp "$found" "$SEG_DIR/$(segment_name "manim-$scene")"
    done
  fi

  # ---- 4. ASCII: ascii.py / render.py (kontrak: --output, opsional --audio/--input) ----
  ascii_script=""
  [ -f "$JOB_DIR/ascii.py" ] && ascii_script="$JOB_DIR/ascii.py"
  [ -z "$ascii_script" ] && [ -f "$JOB_DIR/render.py" ] && ascii_script="$JOB_DIR/render.py"
  if [ -n "$ascii_script" ]; then
    echo "== ascii: $(basename "$ascii_script") =="
    args=(--output "$SEG_DIR/$(segment_name ascii)")
    if [ -n "$audio_generic" ]; then args+=(--audio "$audio_generic"); fi
    source_file=""
    for f in "$JOB_DIR"/*.mp4 "$JOB_DIR"/*.mov "$JOB_DIR"/*.png "$JOB_DIR"/*.jpg "$JOB_DIR"/*.jpeg; do
      [ -f "$f" ] || continue
      source_file="$f"
      break
    done
    if [ -n "$source_file" ]; then args+=(--input "$source_file"); fi
    python3 "$ascii_script" "${args[@]}"
  fi

fi

count="$(find "$SEG_DIR" -maxdepth 1 -type f -name '*.mp4' | wc -l)"
[ "$count" -gt 0 ] || { echo "ERROR: tidak ada segmen yang dihasilkan" >&2; exit 1; }
echo "== $count segmen siap di $SEG_DIR =="
