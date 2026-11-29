#!/usr/bin/env python3
"""Render an LRC + audio pair into a vertical MP4 through a raw RGB24 ffmpeg pipe."""

from __future__ import annotations

import argparse
import bisect
import os
import re
import shutil
import subprocess
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from themes import THEMES, load_theme
from themes.base import FPS, HEIGHT, WIDTH, ease_out

TIME_RE = re.compile(r"\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]")
META_RE = re.compile(r"^\[(ti|ar|al|by|offset|length)\s*:\s*(.*?)\]\s*$", re.IGNORECASE)


def seconds_from_match(match):
    minutes = int(match.group(1))
    seconds = int(match.group(2))
    fraction = match.group(3)
    return minutes * 60 + seconds + (float("0." + fraction) if fraction else 0.0)


def parse_lrc(path):
    meta = {}
    entries = []
    plain = []
    with open(path, encoding="utf-8-sig", errors="replace") as handle:
        raw_lines = handle.read().splitlines()

    for line in raw_lines:
        line = line.strip()
        if not line:
            continue
        meta_match = META_RE.match(line)
        if meta_match:
            meta[meta_match.group(1).lower()] = meta_match.group(2).strip()
            continue
        stamps = list(TIME_RE.finditer(line))
        if stamps:
            text = line[stamps[-1].end():].strip()
            for stamp in stamps:
                entries.append((seconds_from_match(stamp), text))
        else:
            plain.append(line)

    if not entries and plain:
        entries = [(index * 4.0, text) for index, text in enumerate(plain)]

    try:
        offset = float(meta.get("offset", "0")) / 1000.0
    except ValueError:
        offset = 0.0
    entries = [(max(0.0, timestamp + offset), text) for timestamp, text in entries]
    entries.sort(key=lambda item: item[0])

    deduped = []
    for entry in entries:
        if deduped and abs(deduped[-1][0] - entry[0]) < 1e-6 and deduped[-1][1] == entry[1]:
            continue
        deduped.append(entry)

    meta["ti"] = meta.get("ti") or os.path.splitext(os.path.basename(path))[0]
    meta.setdefault("ar", "")
    return meta, deduped


def audio_duration(audio, ffmpeg):
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        result = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries", "format=duration",
             "-of", "default=nw=1:nk=1", audio],
            capture_output=True, text=True,
        )
        try:
            value = float(result.stdout.strip())
            if value > 0:
                return value
        except ValueError:
            pass

    result = subprocess.run([ffmpeg, "-hide_banner", "-i", audio], capture_output=True, text=True)
    match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", result.stderr)
    if match:
        hours, minutes, seconds = match.groups()
        return int(hours) * 3600 + int(minutes) * 60 + float(seconds)
    raise RuntimeError(f"Tidak bisa membaca durasi audio: {audio}")


def build_context(time_seconds, lines, times):
    active = bisect.bisect_right(times, time_seconds) - 1
    if active < 0:
        return {
            "t": time_seconds, "active": -1, "elapsed": 0.0, "progress": 0.0,
            "typing": False, "visible": "", "visible_chars": 0,
        }
    text = lines[active][1]
    elapsed = max(0.0, time_seconds - lines[active][0])
    typing_span = min(1.8, max(0.45, len(text) * 0.055))
    progress = clamp01(elapsed / typing_span)
    visible_chars = int(len(text) * ease_out(progress))
    return {
        "t": time_seconds,
        "active": active,
        "elapsed": elapsed,
        "progress": progress,
        "typing": visible_chars < len(text),
        "visible": text[:visible_chars],
        "visible_chars": visible_chars,
    }


def clamp01(value):
    return max(0.0, min(1.0, value))


def log_tail(path, limit=2500):
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            return handle.read()[-limit:]
    except OSError:
        return ""


def render_video(args, meta, lines):
    ffmpeg = args.ffmpeg or shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg tidak ditemukan di PATH. Gunakan --ffmpeg /path/ke/ffmpeg")

    duration = args.duration if args.duration and args.duration > 0 else audio_duration(args.audio, ffmpeg)
    times = [entry[0] for entry in lines]
    theme = load_theme(args.theme, meta, lines, args.font_dir)

    output = os.path.abspath(args.output)
    os.makedirs(os.path.dirname(output) or ".", exist_ok=True)
    log_path = os.path.splitext(output)[0] + ".ffmpeg.log"

    command = [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "warning",
        "-thread_queue_size", "1",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDTH}x{HEIGHT}",
        "-probesize", "32768", "-analyzeduration", "0",
        "-r", str(FPS), "-i", "-",
        "-thread_queue_size", "1", "-i", args.audio,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-pix_fmt", "yuv420p", "-threads", "2",
        "-c:a", "aac", "-b:a", "192k", "-shortest",
        "-tune", "zerolatency", "-filter_threads", "1", "-filter_complex_threads", "1",
        "-x264-params", "ref=1:frame-threads=1:sliced-threads=1:threads=1",
        output,
    ]

    total_frames = max(1, int(duration * FPS))
    with open(log_path, "w", encoding="utf-8") as log:
        process = subprocess.Popen(
            command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=log
        )
        try:
            for frame_number in range(total_frames):
                time_seconds = frame_number / FPS
                context = build_context(time_seconds, lines, times)
                frame = theme.render(time_seconds, context)
                payload = frame.tobytes()
                process.stdin.write(payload)
                del payload, frame
                if frame_number and frame_number % (FPS * 5) == 0:
                    print(
                        f"render {time_seconds:6.1f}s / {duration:6.1f}s",
                        file=sys.stderr, flush=True,
                    )
        except BrokenPipeError as error:
            raise RuntimeError(
                "ffmpeg berhenti lebih awal. Log:\n" + log_tail(log_path)
            ) from error
        finally:
            try:
                process.stdin.close()
            except (OSError, BrokenPipeError):
                pass
        return_code = process.wait()

    if return_code != 0:
        raise RuntimeError(
            f"ffmpeg gagal dengan kode {return_code}. Log:\n{log_tail(log_path)}"
        )
    return duration, total_frames, log_path


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Video lirik vertikal 1080x1920 dari LRC dan audio tanpa browser."
    )
    parser.add_argument("--lrc", required=True, help="File lirik .lrc atau .txt")
    parser.add_argument("--audio", required=True, help="File audio .mp3 atau .wav")
    parser.add_argument("--output", required=True, help="File output .mp4")
    parser.add_argument("--theme", choices=THEMES, default="whatsapp")
    parser.add_argument("--duration", type=float, help="Batasi durasi render (detik)")
    parser.add_argument("--font-dir", help="Direktori TTF tambahan, pisah dengan ':'")
    parser.add_argument("--ffmpeg", help="Path alternatif ke binary ffmpeg")
    args = parser.parse_args(argv)

    try:
        meta, lines = parse_lrc(args.lrc)
        if not lines:
            raise RuntimeError(f"Tidak ada baris lirik bertimestamp di {args.lrc}")
        duration, frames, log_path = render_video(args, meta, lines)
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1

    size_mb = os.path.getsize(args.output) / (1024 * 1024)
    print(
        f"Selesai: {args.output} | tema={args.theme} | {duration:.1f}s | "
        f"{frames} frame | {size_mb:.2f} MB | log={log_path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
