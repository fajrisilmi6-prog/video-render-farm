#!/usr/bin/env python3
"""BGM bed + SFX deterministik untuk motion-director-engine.

Memakai scene starts dari work/motion-director-vo/timeline.json.
Output: work/motion-director/bgm_sfx/bed.wav dan sfx_mix.wav.
"""

import argparse
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "work" / "motion-director" / "bgm_sfx"


def run(cmd):
    subprocess.run(cmd, check=True, capture_output=True, text=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--timeline", required=True)
    ap.add_argument("--duration", type=float, required=True)
    args = ap.parse_args()
    props = json.loads(Path(args.timeline).read_text(encoding="utf-8"))
    scenes = props.get("scenes") or []
    starts = [int(s.get("startMs", 0)) for s in scenes]
    OUT.mkdir(parents=True, exist_ok=True)
    dur = max(0.1, args.duration)
    bed = OUT / "bed.wav"
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", "sine=frequency=174:sample_rate=48000",
        "-f", "lavfi", "-i", "sine=frequency=261:sample_rate=48000",
        "-filter_complex",
        "[0:a][1:a]amix=inputs=2:normalize=0,lowpass=f=850,volume=0.13[bed]",
        "-map", "[bed]", "-t", f"{dur:.3f}", "-ar", "48000", "-ac", "2",
        "-c:a", "pcm_s16le", str(bed),
    ])
    sfx = OUT / "sfx_mix.wav"
    if len(starts) <= 1:
        run([
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
            "-t", f"{dur:.3f}", "-c:a", "pcm_s16le", str(sfx),
        ])
        return 0
    burst = OUT / "burst.wav"
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "lavfi", "-i", "anoisesrc=d=0.10:c=white:a=0.07:r=48000",
        "-af", "bandpass=f=1900:width_type=o:w=1.1,afade=t=in:st=0:d=0.008,afade=t=out:st=0.06:d=0.04",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(burst),
    ])
    inputs = []
    filters = []
    labels = []
    for i, start_ms in enumerate(starts[1:]):
        inputs.extend(["-i", str(burst)])
        filters.append(f"[{i}:a]adelay={max(0, int(start_ms))}|{max(0, int(start_ms))}[s{i}]")
        labels.append(f"[s{i}]")
    filt = ";".join(filters) + ";" + "".join(labels) + \
        f"amix=inputs={len(labels)}:duration=longest:normalize=0,volume=0.10[sfx]"
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *inputs, "-filter_complex", filt, "-map", "[sfx]",
        "-t", f"{dur:.3f}", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(sfx),
    ])
    print(f"BGM+SFX: {len(starts) - 1} transisi, {dur:.2f}s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
