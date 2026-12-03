#!/usr/bin/env python3
"""Mode TANPA TTS (/lirik, /vscode): pakai audio musik asli dari repo job.

Dijalankan DI RUNNER GitHub Actions, bukan di Homeserver.
Tidak memanggil edge-tts sama sekali.

Input : jobs/<job>/narration.json  (segments: id + text, hanya untuk urutan scene)
        jobs/<job>/audio.mp3|lagu.mp3|song.mp3|musik.mp3|audio.wav|audio.m4a
                (WAJIB sudah di-commit ke repo, tidak boleh path /home/fajri/...)

Output: skills/remotion-three-engine/public/vo.mp3          (salinan audio asli)
        skills/remotion-three-engine/public/scene_timings.json
        skills/remotion-three-engine/public/word_timestamps.json (timing sintetis
                agar animasi typing tetap jalan; overlay caption DIMATIKAN)
        skills/remotion-three-engine/public/audio_duration.json
        skills/remotion-three-engine/public/render_mode.json
"""

import argparse
import json
import math
import shutil
import subprocess
from pathlib import Path

FPS = 30
ENGINE_TAIL = 0.5
AUDIO_CANDIDATES = (
    "audio.mp3",
    "lagu.mp3",
    "song.mp3",
    "musik.mp3",
    "audio.wav",
    "lagu.wav",
    "audio.m4a",
)


def probe_duration(path: Path) -> float:
    out = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=nw=1:nk=1",
            str(path),
        ],
        check=True,
        capture_output=True,
    )
    return float(out.stdout.decode("utf-8").strip())


def write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def _valid(path: Path) -> bool:
    return path.is_file() and path.stat().st_size >= 1024


def pick_audio(job_dir: Path, explicit: str | None, public: Path | None = None) -> Path:
    if explicit:
        path = Path(explicit)
        if not path.is_absolute():
            path = job_dir / path
        if not _valid(path):
            raise SystemExit(f"Audio tidak valid: {path}")
        return path

    # 1) no_tts.json boleh menunjuk audio eksplisit (nama file di job / path repo).
    mode_file = job_dir / "no_tts.json"
    if mode_file.exists():
        try:
            mode = json.loads(mode_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            raise SystemExit(f"no_tts.json tidak valid JSON: {mode_file}")
        for key in ("audio", "public_audio"):
            rel = str(mode.get(key) or "").strip()
            if not rel:
                continue
            for base in (job_dir, job_dir.parent.parent):
                cand = (base / rel) if not Path(rel).is_absolute() else Path(rel)
                if _valid(cand):
                    return cand

    # 2) Nama file konvensional di folder job.
    for name in AUDIO_CANDIDATES:
        cand = job_dir / name
        if _valid(cand):
            return cand

    # 3) Salinan yang sudah di-commit di public/ (aturan Slash Command Router).
    if public is not None:
        for cand in sorted(public.glob("audio/*")):
            if cand.suffix.lower() in {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"} and _valid(cand):
                return cand
        if _valid(public / "vo.mp3"):
            return public / "vo.mp3"

    raise SystemExit(
        "Mode tanpa TTS butuh audio asli di folder job "
        f"({', '.join(AUDIO_CANDIDATES)}) atau di public/audio/. "
        "Jalankan scripts/stage_audio.py lalu commit."
    )


def allocate(scene_texts, window: float):
    """Bagi window detik proporsional ke panjang teks tiap scene."""
    weights = [max(8.0, float(len(text))) for text in scene_texts]
    total = sum(weights)
    rows = []
    cursor = 0.0
    for weight in weights:
        dur = window * weight / total
        rows.append((cursor, cursor + dur))
        cursor += dur
    return rows


def word_timings(text: str, start_s: float, end_s: float):
    tokens = text.split()
    if not tokens:
        return []
    span_ms = max(1.0, (end_s - start_s) * 1000.0)
    weights = [max(1.0, float(len(tok)) + 1.0) for tok in tokens]
    total = sum(weights)
    rows = []
    cursor = start_s * 1000.0
    for tok, weight in zip(tokens, weights):
        dur = span_ms * weight / total
        rows.append(
            {
                "text": tok,
                "start_ms": int(round(cursor)),
                "end_ms": int(round(cursor + dur)),
            }
        )
        cursor += dur
    return rows


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--job", required=True, help="jobs/<nama-job>")
    parser.add_argument("--audio", default=None, help="override nama file audio di job")
    parser.add_argument(
        "--public",
        default="skills/remotion-three-engine/public",
        help="folder public engine three",
    )
    args = parser.parse_args()

    job_dir = Path(args.job)
    public = Path(args.public)
    config_path = job_dir / "narration.json"
    if not config_path.exists():
        raise SystemExit(f"Tidak ditemukan: {config_path}")

    config = json.loads(config_path.read_text(encoding="utf-8"))
    segments = config.get("segments") or []
    if not segments:
        raise SystemExit("narration.json tidak punya segments")

    audio = pick_audio(job_dir, args.audio, public)
    duration = probe_duration(audio)
    if duration <= 0.5:
        raise SystemExit(f"Durasi audio tidak masuk akal: {duration}s")

    ids = [str(seg.get("id") or f"scene-{i + 1}") for i, seg in enumerate(segments)]
    texts = [str(seg.get("text") or "").strip() for seg in segments]

    # Scene terakhir ditutup sampai padding calculateMetadata (audio + 0.5s).
    total_frames = math.ceil((duration + ENGINE_TAIL) * FPS)
    windows = allocate(texts, duration)

    scene_rows = []
    all_words = []
    for idx, (sid, text) in enumerate(zip(ids, texts)):
        start_s, end_s = windows[idx]
        if idx == len(ids) - 1:
            end_s = total_frames / FPS
        start_frame = int(round(start_s * FPS))
        end_frame = int(round(end_s * FPS))
        if end_frame <= start_frame:
            end_frame = start_frame + 1
        scene_rows.append(
            {
                "id": sid,
                "start_frame": start_frame,
                "end_frame": end_frame,
                "duration_frames": end_frame - start_frame,
            }
        )
        for word in word_timings(text, start_s, end_s):
            all_words.append({**word, "scene_id": sid})
        print(
            f"  {sid}: scene {start_s:.3f}s -> {end_s:.3f}s · {len(word_timings(text, start_s, end_s))} kata · {text}"
        )

    public.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(audio, public / "vo.mp3")
    write_json(public / "scene_timings.json", scene_rows)
    write_json(public / "word_timestamps.json", all_words)
    write_json(public / "audio_duration.json", {"duration": round(duration, 3)})
    write_json(
        public / "render_mode.json",
        {"mode": "no_tts", "captions": False, "audio": "vo.mp3"},
    )

    print(
        f"OK tanpa TTS: audio={audio.name} ({duration:.3f}s) · "
        f"{len(scene_rows)} scene · {len(all_words)} kata · caption=OFF"
    )


if __name__ == "__main__":
    main()
