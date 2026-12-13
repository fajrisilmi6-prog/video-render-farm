#!/usr/bin/env python3
"""Gerbang anti-PPT (blocking): gagalkan run bila video punya jendela beku.

Metode: `freezedetect` ffmpeg (noise 0.003, durasi minimal 1 dtk) pada stream
video, lalu hitung freeze terpanjang dan total share freeze dari durasi file.
Semua angka diukur dari file final, bukan tebakan skrip.

Exit code:
  0 = lolos
  1 = FAIL (freeze >= ambang, atau share freeze > ambang)
  2 = error pengukuran (file hilang / ffprobe gagal)

Dipakai di render.yml SEBELUM upload final.mp4, jadi video beku tidak pernah
jadi artefak yang bisa diunduh/dikirim. Jendela beku pendek (< ambang) wajar:
elemen statis sesekali (lower-third) masih lolos selama tidak ada jendela
beku penuh >= ambang berturut-turut.

Usage:
  python3 scripts/freeze_gate.py work/final.mp4 [--max-freeze 1.5] [--max-share 0.20] [--json]
"""
import argparse
import json
import re
import subprocess
import sys


def probe_duration(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", path],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def measure_freezes(path: str) -> list[float]:
    """Daftar durasi freeze (dtk). freezedetect menulis metadata ke stdout."""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", path,
         "-vf", "freezedetect=n=0.003:d=1", "-an", "-f", "metadata", "-"],
        capture_output=True, text=True,
    )
    durs = [float(m) for m in re.findall(r"freeze_duration=([0-9.]+)", proc.stdout)]
    return durs


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("video")
    ap.add_argument("--max-freeze", type=float, default=1.5,
                    help="freeze terpanjang maks yang diizinkan (dtk), default 1.5")
    ap.add_argument("--max-share", type=float, default=0.20,
                    help="share total freeze maks dari durasi (0..1), default 0.20")
    ap.add_argument("--json", action="store_true", help="cetak JSON satu baris")
    args = ap.parse_args()

    try:
        duration = probe_duration(args.video)
        freezes = measure_freezes(args.video)
    except (subprocess.CalledProcessError, ValueError, FileNotFoundError) as e:
        print(json.dumps({"video": args.video, "status": "error", "error": str(e)}))
        return 2

    longest = max(freezes) if freezes else 0.0
    total = sum(freezes)
    share = (total / duration) if duration > 0 else 0.0
    fail = longest >= args.max_freeze or share > args.max_share
    report = {
        "video": args.video,
        "status": "FAIL" if fail else "PASS",
        "duration_s": round(duration, 3),
        "freeze_count": len(freezes),
        "longest_freeze_s": round(longest, 3),
        "total_freeze_s": round(total, 3),
        "freeze_share": round(share, 4),
        "max_freeze_s": args.max_freeze,
        "max_share": args.max_share,
        "freezes_s": [round(f, 3) for f in freezes],
    }
    if args.json:
        print(json.dumps(report))
    else:
        print(
            f"[freeze-gate] {report['status']} {args.video}: durasi={duration:.2f}s "
            f"freeze={len(freezes)}x terpanjang={longest:.2f}s total={total:.2f}s "
            f"share={share:.1%} (ambang: maks {args.max_freeze}s / {args.max_share:.0%})"
        )
        if fail:
            print("[freeze-gate] Perbaikan: tambah gerakan per scene (idle maskot, "
                  "drift kamera, transisi kartu) — jangan biarkan satu scene diam >1.5 dtk.")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
