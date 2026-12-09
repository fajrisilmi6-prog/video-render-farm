#!/usr/bin/env python3
"""BGM bed + SFX ganti-scene deterministik untuk jalur explainer/flat_vector.

Dijalankan di runner GitHub Actions (bukan di Homeserver).
Input : jobs/<job>/remotion_job.json (scenes[].startMs dari timeline VO)
Output: work/bgm_sfx/bed.wav , work/bgm_sfx/sfx_mix.wav

Bed: dua sinus harmonis (196 Hz + 294 Hz) + lowpass 700 Hz, volume -16 dB,
sama seperti mux cartoon yang sudah terverifikasi di workflow.
SFX: 120 ms noise burst terfilter bandpass pada tiap scene start (kecuali
scene pertama), volume -20 dB - tanda ganti scene yang tidak menimpa VO.
"""
import argparse
import json
import math
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / "work" / "bgm_sfx"


def run(cmd):
    subprocess.run(cmd, check=True, capture_output=True, text=True)


def probe(path: str) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", path],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    return float(out)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--timeline", required=True, help="work/remotion-vo/timeline.json (props dgn scenes[].startMs)")
    ap.add_argument("--duration", type=float, required=True, help="Durasi VO detik")
    args = ap.parse_args()

    props = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    scenes = props.get("scenes") or []
    starts_ms = [int(s.get("startMs", 0)) for s in scenes]

    WORK.mkdir(parents=True, exist_ok=True)
    dur = max(0.1, args.duration)

    # --- Bed harmonis -16 dB (~0.158) ---
    bed = WORK / "bed.wav"
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", "sine=frequency=196:sample_rate=48000",
        "-f", "lavfi", "-i", "sine=frequency=294:sample_rate=48000",
        "-filter_complex",
        "[0:a][1:a]amix=inputs=2:normalize=0,lowpass=f=700,volume=0.158[bed]",
        "-map", "[bed]", "-t", f"{dur:.3f}", "-ar", "48000", "-ac", "2",
        "-c:a", "pcm_s16le", str(bed),
    ])

    # --- SFX per ganti scene: noise burst 120 ms bandpass, -20 dB (0.10) ---
    sfx = WORK / "sfx_mix.wav"
    if len(starts_ms) <= 1:
        run([
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
            "-t", f"{dur:.3f}", "-c:a", "pcm_s16le", str(sfx),
        ])
        print(f"BGM+SFX: bed {dur:.2f}s, tanpa SFX (scene tunggal)")
        return 0

    burst = WORK / "burst.wav"
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", "anoisesrc=d=0.12:c=white:a=0.08:r=48000",
        "-af", "bandpass=f=1600:width_type=o:w=1.2,afade=t=in:st=0:d=0.01,afade=t=out:st=0.07:d=0.05",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(burst),
    ])

    inputs = []
    filters = []
    labels = []
    for i, start_ms in enumerate(starts_ms[1:]):
        idx = len(inputs) // 2
        delay = max(0, int(start_ms))
        inputs.extend(["-i", str(burst)])
        filters.append(f"[{idx}:a]adelay={delay}|{delay}[s{i}]")
        labels.append(f"[s{i}]")
    filt = ";".join(filters) + ";" + "".join(labels) + \
        f"amix=inputs={len(labels)}:duration=longest:normalize=0,volume=0.10[sfx]"
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *inputs,
        "-filter_complex", filt,
        "-map", "[sfx]", "-t", f"{dur:.3f}", "-ar", "48000", "-ac", "2",
        "-c:a", "pcm_s16le", str(sfx),
    ])
    print(f"BGM+SFX: bed {dur:.2f}s @-16dB, {len(starts_ms)-1} SFX ganti-scene @-20dB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
