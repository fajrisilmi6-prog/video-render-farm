#!/usr/bin/env python3
"""
All-in-one Kinetic Mograph Audio & QA Tool:
1. Extract 30 fps RMS audio envelope JSON (for LiveWaveform & beat sync)
2. Generate 2 fps / 6 fps contact sheets for reference dissection & visual QA
3. Measure smoothness metrics at explicit sampling FPS (e.g. 10 fps or 30 fps)
   on BOTH full-frame AND center-crop (default 50%x50%) so drifting background
   gradients cannot mask a static main subject!

Usage:
  python3 qa_and_audio_tools.py audio <input.mp4> <out_audio.mp3> <out_wave.json> [fps=30]
  python3 qa_and_audio_tools.py sheet <input.mp4> <out_sheet.png> [fps=2] [cols=8] [rows=6]
  python3 qa_and_audio_tools.py metrics <video.mp4> [--fps 10] [--center 0.5] [--thresh 0.15]
  python3 qa_and_audio_tools.py loudnorm <in.wav> <out.wav> [--i -16] [--tp -1.5] [--lra 11]
  python3 qa_and_audio_tools.py silence <audio> [--noise -45dB] [--dur 0.8]
  python3 qa_and_audio_tools.py loudness <audio>
"""
import argparse
import json
import subprocess
import sys
import re
import numpy as np


def extract_audio_and_rms(video_path: str, out_mp3: str, out_json: str, fps: int = 30):
    subprocess.run(
        ["ffmpeg", "-y", "-i", video_path, "-vn", "-c:a", "libmp3lame", "-b:a", "192k", out_mp3],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    sr = 16000
    proc = subprocess.run(
        ["ffmpeg", "-i", out_mp3, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        check=True,
    )
    samples = np.frombuffer(proc.stdout, dtype=np.float32)
    step = int(sr / fps)
    n_frames = max(1, len(samples) // step)
    rms = []
    for i in range(n_frames):
        chunk = samples[i * step : (i + 1) * step]
        val = float(np.sqrt(np.mean(chunk**2))) if len(chunk) else 0.0
        rms.append(val)
    peak = max(rms) if rms else 1.0
    norm = [round(min(1.0, v / (peak + 1e-6)), 4) for v in rms]
    with open(out_json, "w") as f:
        json.dump({"fps": fps, "frames": len(norm), "rms": norm}, f)
    print(f"Saved {out_mp3} & {out_json} ({len(norm)} frames @ {fps} fps)")


def make_contact_sheet(video_path: str, out_png: str, fps: float = 2, cols: int = 8, rows: int = 6):
    vf = f"fps={fps},scale=320:-1,tile={cols}x{rows}"
    subprocess.run(
        ["ffmpeg", "-y", "-i", video_path, "-vf", vf, "-frames:v", "1", out_png],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"Saved contact sheet: {out_png} ({fps} fps, {cols}x{rows})")


def _compute_stats(frames: np.ndarray, thresh: float):
    diffs = np.mean(np.abs(frames[1:] - frames[:-1]), axis=(1, 2))
    near_static = float(np.mean(diffs < thresh) * 100.0)
    jerk = float(np.mean(np.abs(np.diff(diffs, n=2)))) if len(diffs) > 2 else 0.0
    return float(np.mean(diffs)), near_static, jerk


def measure_metrics(video_path: str, sample_fps: float = 10.0, center_ratio: float = 0.5, thresh: float = 0.15):
    size = 160
    vf = f"fps={sample_fps},scale={size}:{size},format=gray"
    proc = subprocess.run(
        ["ffmpeg", "-i", video_path, "-vf", vf, "-f", "rawvideo", "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        check=True,
    )
    frames = np.frombuffer(proc.stdout, dtype=np.uint8).reshape(-1, size, size).astype(np.float32)
    full_diff, full_static, full_jerk = _compute_stats(frames, thresh)

    # Center crop (e.g. 50%x50% focal area) so drifting backgrounds/bottom waveforms cannot cheat the score
    margin = int(size * (1.0 - center_ratio) / 2.0)
    center_frames = frames[:, margin : size - margin, margin : size - margin]
    ctr_diff, ctr_static, ctr_jerk = _compute_stats(center_frames, thresh)

    print(
        f"[{video_path}] sample_fps={sample_fps:g} | frames={len(frames)} | thresh={thresh}\n"
        f"  FULL FRAME         : mean_diff={full_diff:.3f}, near_static={full_static:.2f}%, mean_jerk={full_jerk:.3f}\n"
        f"  CENTER ({int(center_ratio*100)}%x{int(center_ratio*100)}%) : mean_diff={ctr_diff:.3f}, near_static={ctr_static:.2f}%, mean_jerk={ctr_jerk:.3f}"
    )


def loudnorm_two_pass(in_path: str, out_path: str, target_i=-16.0, target_tp=-1.5, target_lra=11):
    """Normalisasi loudness 2-pass (linear) untuk track VO sebelum stitch.

    Pass 1 mengukur statistik, pass 2 menerapkan measured_* persis.
    Jangan dipakai pada mix berisi lagu (mode /lirik): pump keseluruhan lagu.
    """
    base = f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}"
    # Audio-only pass 1: decode video ikut membuang waktu, dan ffmpeg newer
    # hanya menulis blok JSON loudnorm saat stream audio diproses penuh.
    proc = subprocess.run(
        ["ffmpeg", "-vn", "-i", in_path, "-af", f"{base}:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    def grab(key):
        m = re.search(rf'"{key}"\s*:\s*"([^"]+)"', proc.stderr)
        return m.group(1) if m else None
    # ffmpeg loudnorm JSON memakai input_*/output_*, BUKAN measured_*.
    # measured_* adalah nama parameter pass-2; membaca measured_* dari pass-1
    # selalu None -> RuntimeError. offset pass-2 = target_offset pass-1.
    measured = {
        "measured_I": grab("input_i"),
        "measured_LRA": grab("input_lra"),
        "measured_TP": grab("input_tp"),
        "measured_thresh": grab("input_thresh"),
        "offset": grab("target_offset"),
    }
    if any(v is None for v in measured.values()):
        raise RuntimeError(f"loudnorm pass-1: field hilang {measured}")
    filt = (
        f"{base}:measured_I={measured['measured_I']}:measured_LRA={measured['measured_LRA']}"
        f":measured_TP={measured['measured_TP']}:measured_thresh={measured['measured_thresh']}"
        f":offset={measured['offset']}:linear=true"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-i", in_path, "-af", filt, "-ar", "48000", "-ac", "2", out_path],
        check=True, capture_output=True,
    )
    print(f"[loudnorm] I={target_i} TP={target_tp} LRA={target_lra} -> {out_path}")


def silence_report(audio_path: str, noise="-45dB", dur=0.8):
    """Daftar interval hening >= dur detik (QA jeda VO / kandidat trim)."""
    proc = subprocess.run(
        ["ffmpeg", "-i", audio_path, "-af", f"silencedetect=n={noise}:d={dur}", "-f", "null", "-"],
        capture_output=True, text=True, check=False,
    )
    starts = re.findall(r"silence_start: ([0-9.]+)", proc.stderr)
    ends = re.findall(r"silence_end: ([0-9.]+)", proc.stderr)
    pairs = list(zip(starts, ends))
    for s, e in pairs:
        print(f"  silence {float(s):.2f}s - {float(e):.2f}s ({float(e)-float(s):.2f}s)")
    print(f"[silence] {len(pairs)} interval >= {dur}s pada {noise}: {audio_path}")
    return pairs


def loudness_report(audio_path: str):
    """Ringkasan EBU R128 via ebur128: integrated, loudness range, true peak."""
    proc = subprocess.run(
        ["ffmpeg", "-nostats", "-i", audio_path, "-filter_complex", "ebur128", "-f", "null", "-"],
        capture_output=True, text=True, check=False,
    )
    block = proc.stderr.rsplit("Summary:", 1)[-1] if "Summary:" in proc.stderr else proc.stderr[-1500:]
    for line in block.splitlines():
        if re.search(r"I:|LRA:|True peak|Peak:", line):
            print(" ", line.strip())
    if "Summary:" not in proc.stderr:
        raise RuntimeError("ebur128: ringkasan tidak ditemukan (file audio valid?)")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    cmd = sys.argv[1]
    if cmd == "audio":
        extract_audio_and_rms(
            sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]) if len(sys.argv) > 5 else 30
        )
    elif cmd == "sheet":
        make_contact_sheet(
            sys.argv[2],
            sys.argv[3],
            float(sys.argv[4]) if len(sys.argv) > 4 else 2.0,
            int(sys.argv[5]) if len(sys.argv) > 5 else 8,
            int(sys.argv[6]) if len(sys.argv) > 6 else 6,
        )
    elif cmd == "metrics":
        parser = argparse.ArgumentParser()
        parser.add_argument("video")
        parser.add_argument("--fps", type=float, default=10.0)
        parser.add_argument("--center", type=float, default=0.5)
        parser.add_argument("--thresh", type=float, default=0.15)
        args = parser.parse_args(sys.argv[2:])
        measure_metrics(args.video, sample_fps=args.fps, center_ratio=args.center, thresh=args.thresh)
    elif cmd == "loudnorm":
        parser = argparse.ArgumentParser()
        parser.add_argument("input")
        parser.add_argument("output")
        parser.add_argument("--i", type=float, default=-16.0)
        parser.add_argument("--tp", type=float, default=-1.5)
        parser.add_argument("--lra", type=float, default=11)
        args = parser.parse_args(sys.argv[2:])
        loudnorm_two_pass(args.input, args.output, args.i, args.tp, args.lra)
    elif cmd == "silence":
        parser = argparse.ArgumentParser()
        parser.add_argument("audio")
        parser.add_argument("--noise", default="-45dB")
        parser.add_argument("--dur", type=float, default=0.8)
        args = parser.parse_args(sys.argv[2:])
        silence_report(args.audio, args.noise, args.dur)
    elif cmd == "loudness":
        loudness_report(sys.argv[2])
    else:
        print(f"Unknown command: {cmd}")
        sys.exit(1)
