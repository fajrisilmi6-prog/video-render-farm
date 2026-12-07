#!/usr/bin/env python3
"""Helper bersama generator VO edge-tts (dijalankan DI RUNNER GitHub Actions).

Satu-satunya tempat definisi: subprocess run, ffprobe durasi, tulis JSON,
sintesis edge-tts per kata (WordBoundary) dengan retry seragam, dan gabung
audio via ffmpeg adelay/amix. Lima generator (gen_cartoon_vo, gen_three_vo,
gen_vo_remotion, gen_vo_shorts_id, gen_vo_shorts_skill) mengimpor modul ini;
perbedaan antar-generator hanya skema job -> file output.
"""

import asyncio
import json
import subprocess
from pathlib import Path

TICKS_PER_MS = 10_000


def run(cmd, capture=False):
    return subprocess.run(
        cmd,
        check=True,
        stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )


def probe_duration(path):
    result = run(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=nw=1:nk=1", str(path),
        ],
        capture=True,
    )
    return float(result.stdout.decode("utf-8").strip())


def write_json(path, payload):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


async def synthesize_words(text, voice, path, rate=None, attempts=4, label="edge-tts"):
    """Sintesis satu teks -> file audio di `path` + daftar kata WordBoundary.

    Retry seragam untuk semua generator (sebelumnya shorts-id/shorts-skill
    tanpa retry). Menghapus file parsial sebelum percobaan ulang.
    Return: (duration_seconds, [{"text","start_ms","end_ms"}, ...])
    """
    import edge_tts

    path = Path(path)
    last_error = None
    for attempt in range(1, attempts + 1):
        words = []
        try:
            if path.exists():
                path.unlink()
            kwargs = {"boundary": "WordBoundary"}
            if rate:
                kwargs["rate"] = str(rate)
            communicate = edge_tts.Communicate(text, voice, **kwargs)
            with path.open("wb") as handle:
                async for chunk in communicate.stream():
                    if chunk["type"] == "audio":
                        handle.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start_ms = int(chunk["offset"]) // TICKS_PER_MS
                        duration_ms = int(chunk["duration"]) // TICKS_PER_MS
                        words.append(
                            {
                                "text": chunk["text"],
                                "start_ms": start_ms,
                                "end_ms": start_ms + duration_ms,
                            }
                        )
            if path.exists() and path.stat().st_size > 0 and words:
                return probe_duration(path), words
            raise RuntimeError("Edge-TTS menghasilkan audio kosong")
        except Exception as exc:  # close 1006 / rate-limit / jaringan flaky
            last_error = exc
            print(
                f"  {label} attempt {attempt}/{attempts} gagal "
                f"({exc.__class__.__name__}): {exc}"
            )
            if attempt < attempts:
                await asyncio.sleep(1.5 * attempt)
    raise RuntimeError(f"{label} gagal setelah {attempts} retry: {last_error}") from last_error


def combine_audio(paths, starts, total_or_out, out_path=None):
    """Gabung potongan VO dengan adelay per potongan lalu amix.

    Dua bentuk panggilan yang dipakai generator existing:
    - combine_audio(paths, starts, total_duration, wav_path)  -> wav pcm_s16le,
      dipotong persis total_duration (apad+atrim, alimiter 0.95)
    - combine_audio(paths, starts, out_path)                  -> mp3 192k tanpa trim paksa
    """
    inputs = []
    for path in paths:
        inputs.extend(["-i", str(path)])

    filters = []
    labels = []
    for index, (_, start) in enumerate(zip(paths, starts)):
        delay_ms = int(round(start * 1000))
        label = f"v{index}"
        filters.append(
            f"[{index}:a]aresample=48000,"
            f"aformat=sample_rates=48000:channel_layouts=stereo,"
            f"adelay={delay_ms}|{delay_ms}[{label}]"
        )
        labels.append(f"[{label}]")

    if out_path is None:  # bentuk lama: (paths, starts, out_path)
        out_path = total_or_out
        filters.append(
            "".join(labels)
            + "amix=inputs=%d:duration=longest:normalize=0,alimiter=limit=0.95[vo]" % len(paths)
        )
        run([
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            *inputs,
            "-filter_complex", ";".join(filters),
            "-map", "[vo]",
            "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "48000", "-ac", "2",
            str(out_path),
        ])
        return

    total_duration = total_or_out
    filters.append(
        "".join(labels)
        + f"amix=inputs={len(paths)}:duration=longest:normalize=0,"
        + f"apad,atrim=duration={total_duration:.3f},alimiter=limit=0.95[vo]"
    )
    run([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        *inputs,
        "-filter_complex", ";".join(filters),
        "-map", "[vo]",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(out_path),
    ])
