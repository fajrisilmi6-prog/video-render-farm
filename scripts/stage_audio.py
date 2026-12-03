#!/usr/bin/env python3
"""Stage audio untuk job /lirik & /vscode (mode tanpa TTS).

Dijalankan DI HOMESERVER (bukan runner). Tugasnya menyalin file audio lokal
milik user (mis. /home/fajri/Music/lagu.mp3) ke dalam repo agar terbaca
GitHub Actions:

  jobs/<job>/audio.<ext>                                  <- sumber kanonik job
  skills/remotion-three-engine/public/audio/<job>.<ext>    <- salinan public/ (di-commit)

Runner kemudian menyalin audio public itu ke
skills/remotion-three-engine/public/vo.mp3 saat build. Tidak ada path
/home/fajri/... yang boleh muncul di Scene.tsx / narration.json / engine.

Contoh:
  python3 scripts/stage_audio.py \
    --job negoro-angin-cinematic3d-vscode-01 \
    --from /home/fajri/Music/lagu.mp3

Setelah script ini jalan, commit & push:
  git add jobs/<job> skills/remotion-three-engine/public/audio
  git commit -m "audio(job): <job>"
  git push
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PUBLIC_AUDIO = REPO / "skills" / "remotion-three-engine" / "public" / "audio"
ALLOWED_EXT = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
CANDIDATES = (
    "audio.mp3",
    "lagu.mp3",
    "song.mp3",
    "musik.mp3",
    "audio.wav",
    "lagu.wav",
    "audio.m4a",
    "audio.flac",
    "audio.aac",
    "audio.ogg",
)
LOCAL_MARKERS = ("/home/fajri", "/Users/", "C:\\Users\\")


def die(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    raise SystemExit(1)


def probe(path: Path) -> float:
    out = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,format_name",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
    )
    if out.returncode != 0:
        die(f"ffprobe gagal membaca audio: {path}")
    data = json.loads(out.stdout or b"{}").get("format") or {}
    return float(data.get("duration") or 0.0)


def detect_kind(job_dir: Path) -> str:
    if (job_dir / "ui_plan.json").exists():
        return "ui_lyric"
    if (job_dir / "song_config.json").exists():
        return "three_dynamic"
    if (job_dir / "narration.json").exists():
        return "three_dynamic"
    return "unknown"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--job", required=True, help="nama folder di jobs/")
    parser.add_argument("--from", dest="src", required=True, help="path audio lokal")
    parser.add_argument("--keep", action="store_true", help="jangan hapus audio lama di job")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    job_dir = REPO / "jobs" / args.job
    if not job_dir.is_dir():
        die(f"Folder job tidak ada: {job_dir}")

    src = Path(args.src).expanduser()
    if not src.is_file():
        die(f"File audio tidak ditemukan: {src}")
    if src.suffix.lower() not in ALLOWED_EXT:
        die(f"Ekstensi {src.suffix} tidak didukung (pakai {sorted(ALLOWED_EXT)})")
    if src.stat().st_size < 1024:
        die(f"File audio terlalu kecil: {src}")

    duration = probe(src)
    if duration <= 0.5:
        die(f"Durasi audio tidak masuk akal: {duration}s")

    kind = detect_kind(job_dir)
    if kind not in {"three_dynamic", "ui_lyric"}:
        die(f"Job {args.job} bukan three_dynamic/ui_lyric (kind={kind}) — no-TTS tidak berlaku")

    target_job = job_dir / f"audio{src.suffix.lower()}"
    target_pub = PUBLIC_AUDIO / f"{args.job}{src.suffix.lower()}"

    print(f"Job      : {args.job} ({kind})")
    print(f"Sumber   : {src} ({duration:.2f}s, {src.stat().st_size / 1024:.0f} KB)")
    print(f"-> job   : {target_job.relative_to(REPO)}")
    print(f"-> public: {target_pub.relative_to(REPO)}")

    if args.dry_run:
        print("DRY-RUN: tidak ada file yang ditulis.")
        return

    if not args.keep:
        for name in CANDIDATES:
            old = job_dir / name
            if old.exists() and old != target_job:
                old.unlink()
                print(f"Hapus audio lama: {old.relative_to(REPO)}")

    job_dir.mkdir(parents=True, exist_ok=True)
    PUBLIC_AUDIO.mkdir(parents=True, exist_ok=True)
    # Hapus salinan public lama dengan ekstensi lain agar tidak ambigu.
    for old in PUBLIC_AUDIO.glob(f"{args.job}.*"):
        if old != target_pub:
            old.unlink()
            print(f"Hapus public lama: {old.relative_to(REPO)}")
    if src.resolve() != target_job.resolve():
        shutil.copyfile(src, target_job)
    if src.resolve() != target_pub.resolve():
        shutil.copyfile(src, target_pub)

    mode_file = job_dir / "no_tts.json"
    mode_payload = {
        "mode": "no_tts",
        "reason": "/lirik - /vscode: audio musik asli, tanpa edge-tts, tanpa subtitle overlay",
        "audio": target_job.name,
        "public_audio": str(target_pub.relative_to(REPO)),
        "captions": False,
    }
    mode_file.write_text(
        json.dumps(mode_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Tulis    : {mode_file.relative_to(REPO)} (captions=false)")

    # Pastikan tidak ada path lokal yang bocor ke kode job.
    leaks = []
    for path in list(job_dir.glob("*.tsx")) + list(job_dir.glob("*.json")):
        text = path.read_text(encoding="utf-8", errors="ignore")
        for marker in LOCAL_MARKERS:
            if marker in text:
                leaks.append(f"{path.relative_to(REPO)}: {marker}")
    if leaks:
        die("Path lokal terdeteksi di kode job:\n  " + "\n  ".join(leaks))

    # Pastikan salinan public tidak di-ignore git.
    check = subprocess.run(
        ["git", "check-ignore", "-q", str(target_pub)], cwd=REPO, capture_output=True
    )
    if check.returncode == 0:
        die(f"{target_pub.relative_to(REPO)} di-ignore git — tidak akan terbaca Actions")

    print("\nSiap commit:")
    print(f"  cd {REPO}")
    print(f"  git add {target_job.relative_to(REPO)} {target_pub.relative_to(REPO)} {mode_file.relative_to(REPO)}")
    print(f"  git commit -m \"audio(job): {args.job} tanpa TTS\" && git push")


if __name__ == "__main__":
    main()
